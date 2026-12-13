import { randomUUID } from 'node:crypto'
import { COVER_LETTER_INSTRUCTIONS, WRITE_COVER_LETTER, coverLetterContext } from '../ai/cover-letter-prompt.ts'
import { ModelError, type ChatTurn, type LanguageModel } from '../ai/model.ts'
import type { JobRepository } from '../jobs/repository.ts'
import { pdfText } from '../profile/pdf-text.ts'
import type { ProfileService } from '../profile/service.ts'
import { MAX_CONTEXT_CHARS, type JobChat } from './job-chat.ts'
import type { ChatRepository } from './repository.ts'

export type ChatResult =
  | { ok: true; chat: JobChat }
  | { ok: false; status: 400 | 404 | 409 | 422 | 502; error: string }

/**
 * The Job Chat rules, with no HTTP in it.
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

  async function read(jobId: string): Promise<JobChat> {
    return { jobId, ...(await chats.read(jobId)), model: model.name }
  }

  return {
    async getChat(jobId: string): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return { ok: false, status: 404, error: 'That Job was not found.' }
      return { ok: true, chat: await read(jobId) }
    },

    async chooseCv(jobId: string, cvVersionId: string): Promise<ChatResult> {
      if (!(await jobs.find(jobId))) return { ok: false, status: 404, error: 'That Job was not found.' }
      if (!(await profile.getPdf(cvVersionId))) return { ok: false, status: 400, error: 'That CV was not found.' }
      await chats.chooseCv(jobId, cvVersionId)
      return { ok: true, chat: await read(jobId) }
    },

    /** The one-click "Write a Cover Letter": asks the model for a first draft from this CV Version. */
    async writeCoverLetter(jobId: string, cvVersionId: string): Promise<ChatResult> {
      const job = await jobs.find(jobId)
      if (!job) return { ok: false, status: 404, error: 'That Job was not found.' }
      const { exists, notOnMyCv } = await profile.getProfile()
      if (!exists) return { ok: false, status: 409, error: 'Add a CV to your Profile first.' }
      const pdf = await profile.getPdf(cvVersionId)
      if (!pdf) return { ok: false, status: 400, error: 'Choose a CV first.' }

      const cvText = await pdfText(pdf.bytes)
      if (!cvText) {
        return {
          ok: false,
          status: 422,
          error: 'No text could be read from that CV. It may be a scanned image; upload a PDF with selectable text.',
        }
      }
      if (job.description.length > MAX_CONTEXT_CHARS || cvText.length > MAX_CONTEXT_CHARS) {
        return { ok: false, status: 422, error: 'The job ad or the CV is too long to send to the AI.' }
      }

      const history = (await chats.read(jobId)).messages
      const turns: ChatTurn[] = [
        ...history.map((m): ChatTurn => ({ role: m.author === 'ai' ? 'assistant' : 'user', text: m.text })),
        { role: 'user', text: WRITE_COVER_LETTER },
      ]

      let reply
      try {
        reply = await model.reply({
          instructions: COVER_LETTER_INSTRUCTIONS,
          context: coverLetterContext({ job, cvText, notOnMyCv }),
          turns,
        })
      } catch (error) {
        if (error instanceof ModelError) {
          // The cause names the AWS error, never the prompt or the CV.
          console.error(`Cover Letter for ${jobId} failed:`, error.cause ?? error.kind)
          return { ok: false, status: 502, error: error.message }
        }
        throw error
      }

      await chats.addExchange(jobId, cvVersionId, [
        { id: randomUUID(), author: 'user', kind: 'message', text: WRITE_COVER_LETTER, cvVersionId },
        {
          id: randomUUID(),
          author: 'ai',
          kind: 'letter',
          text: reply.text,
          cvVersionId,
          model: reply.model,
          usage: reply.usage,
        },
      ])
      return { ok: true, chat: await read(jobId) }
    },
  }
}
