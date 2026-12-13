import { randomUUID } from 'node:crypto'
import { COVER_LETTER_INSTRUCTIONS, coverLetterContext } from '../ai/cover-letter-prompt.ts'
import { ModelError, type ChatTurn, type LanguageModel } from '../ai/model.ts'
import type { JobRepository } from '../jobs/repository.ts'
import { pdfText } from '../profile/pdf-text.ts'
import type { ProfileService } from '../profile/service.ts'
import {
  MAX_CONTEXT_CHARS,
  MAX_MESSAGE_CHARS,
  MAX_PASTED_LETTER_CHARS,
  type ChatMessage,
  type JobChat,
} from './job-chat.ts'
import type { ChatRepository } from './repository.ts'

export type ChatResult =
  | { ok: true; chat: JobChat }
  | { ok: false; status: 400 | 404 | 409 | 422 | 502; error: string }

const fail = (status: 400 | 404 | 409 | 422 | 502, error: string): ChatResult => ({ ok: false, status, error })
const NO_JOB = fail(404, 'That Job was not found.')

/**
 * The Job Chat and Applied rules, with no HTTP in it.
 * Nothing is saved unless the model answered: a failed request leaves the chat as it was.
 */
export type ChatService = ReturnType<typeof createChatService>

export function createChatService(deps: {
  jobs: JobRepository
  profile: ProfileService
  chats: ChatRepository
  model: LanguageModel
}) {
  const { jobs, profile, chats, model } = deps

  async function read(jobId: string): Promise<ChatResult> {
    return { ok: true, chat: { jobId, ...(await chats.read(jobId)), model: model.name } }
  }

  return {
    async getChat(jobId: string): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return NO_JOB
      return read(jobId)
    },

    /**
     * Picks the CV Version for this Job. confirm = "Use this CV" (step 1 done).
     * Picking a different CV undoes step 1, and adds "Now using …" once the chat has started.
     */
    async chooseCv(jobId: string, cvVersionId: string, confirm: boolean): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return NO_JOB
      if (!(await profile.getPdf(cvVersionId))) return fail(400, 'That CV was not found.')
      const current = await chats.read(jobId)
      const changed = current.cvVersionId !== cvVersionId
      const confirmed = confirm || (!changed && current.cvConfirmed)
      const switchLine =
        changed && current.messages.length > 0
          ? [{ id: randomUUID(), author: 'user' as const, kind: 'cv-switch' as const, text: '', cvVersionId }]
          : []
      await chats.setCv(jobId, cvVersionId, confirmed, switchLine)
      return read(jobId)
    },

    /**
     * Sends a message to the AI ("Write a Cover Letter" is one too) and saves both.
     * cvVersionId is the CV the page shows; it is used when the chat has none yet.
     */
    async send(jobId: string, rawText: string, cvVersionId?: string): Promise<ChatResult> {
      const text = rawText.trim()
      if (!text) return fail(400, 'Write a message first.')
      if (text.length > MAX_MESSAGE_CHARS) return fail(400, `That message is too long. The limit is ${MAX_MESSAGE_CHARS} characters.`)
      const job = await jobs.find(jobId)
      if (!job) return NO_JOB
      const { exists, notOnMyCv } = await profile.getProfile()
      if (!exists) return fail(409, 'Add a CV to your Profile first.')

      const current = await chats.read(jobId)
      const cvId = current.cvVersionId ?? cvVersionId
      const pdf = cvId ? await profile.getPdf(cvId) : null
      if (!cvId || !pdf) return fail(400, 'Choose a CV first.')

      const cvText = await pdfText(pdf.bytes)
      if (!cvText) {
        return fail(422, 'No text could be read from that CV. It may be a scanned image; upload a PDF with selectable text.')
      }
      if (job.description.length > MAX_CONTEXT_CHARS || cvText.length > MAX_CONTEXT_CHARS) {
        return fail(422, 'The job ad or the CV is too long to send to the AI.')
      }

      let reply
      try {
        reply = await model.reply({
          instructions: COVER_LETTER_INSTRUCTIONS,
          context: coverLetterContext({ job, cvText, notOnMyCv }),
          turns: [...current.messages.flatMap(toTurns), { role: 'user', text }],
        })
      } catch (error) {
        if (error instanceof ModelError) {
          // The cause names the AWS error, never the prompt or the CV.
          console.error(`Job Chat for ${jobId} failed:`, error.cause ?? error.kind)
          return fail(502, error.message)
        }
        throw error
      }

      if (!current.cvVersionId) await chats.setCv(jobId, cvId, false)
      await chats.addMessages(jobId, [
        { id: randomUUID(), author: 'user', kind: 'message', text, cvVersionId: cvId },
        {
          id: randomUUID(),
          author: 'ai',
          kind: reply.kind,
          text: reply.text,
          cvVersionId: cvId,
          model: reply.model,
          usage: reply.usage,
        },
      ])
      return read(jobId)
    },

    /** A letter the user wrote elsewhere. It joins the Job Chat and becomes the Cover Letter. */
    async pasteLetter(jobId: string, rawText: string): Promise<ChatResult> {
      const text = rawText.trim()
      if (!text) return fail(400, 'Paste your letter first.')
      if (text.length > MAX_PASTED_LETTER_CHARS) return fail(400, 'That letter is too long.')
      if (!(await jobs.find(jobId))) return NO_JOB
      const current = await chats.read(jobId)
      const id = randomUUID()
      await chats.addMessages(jobId, [{ id, author: 'user', kind: 'letter', text, cvVersionId: current.cvVersionId }], id)
      return read(jobId)
    },

    /** "Use as Cover Letter": step 2 done. Only letters can be chosen, never ordinary answers. */
    async chooseLetter(jobId: string, messageId: string): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return NO_JOB
      if (!(await chats.chooseLetter(jobId, messageId))) return fail(400, 'Only a letter from this Job Chat can be chosen.')
      return read(jobId)
    },

    /** Starts the Application: keeps a copy of the chosen Cover Letter and the CV Version as they are now. */
    async markApplied(jobId: string): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return NO_JOB
      const current = await chats.read(jobId)
      const letter = current.messages.find((m) => m.id === current.chosenLetterId)
      const saved = await chats.markApplied(jobId, letter?.text ?? null, current.cvVersionId)
      if (!saved) return fail(409, 'This Job is already marked Applied.')
      return read(jobId)
    },

    /** For a Job marked Applied by mistake. The chat stays as it is. */
    async undoApplied(jobId: string): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return NO_JOB
      await chats.undoApplied(jobId)
      return read(jobId)
    },
  }
}

/** How a saved message reads to the model. */
function toTurns(message: ChatMessage): ChatTurn[] {
  if (message.kind === 'cv-switch') {
    return [{ role: 'user', text: 'I switched to another CV. From now on, use the CV in <cv>.' }]
  }
  if (message.author === 'ai') return [{ role: 'assistant', text: message.text }]
  if (message.kind === 'letter') {
    return [{ role: 'user', text: `Here is a Cover Letter I wrote myself:\n\n${message.text}` }]
  }
  return [{ role: 'user', text: message.text }]
}
