import { failureMessage } from '../../../shared/api.ts'
import type { Profile } from '../../profile/profile.ts'

// Same shapes as apps/api/src/chat/job-chat.ts. The web app keeps its own copy.

export type ChatMessage = {
  id: string
  author: 'user' | 'ai'
  /** 'letter' by the user is one they pasted; 'cv-switch' is the line "Now using …". */
  kind: 'message' | 'letter' | 'answer' | 'cv-switch'
  text: string
  cvVersionId: string | null
  createdAt: string
}

export type Application = {
  /** YYYY-MM-DD */
  appliedOn: string
  /** The Cover Letter as it was when marked Applied. */
  coverLetter: string | null
  cvVersionId: string | null
}

export type JobChat = {
  jobId: string
  cvVersionId: string | null
  /** Step 1 done: "Use this CV" was pressed. */
  cvConfirmed: boolean
  /** Step 2 done: the letter chosen with "Use as Cover Letter". */
  chosenLetterId: string | null
  messages: ChatMessage[]
  application: Application | null
  /** The model that answers, e.g. eu.anthropic.claude-sonnet-4-6. */
  model: string
}

export const WRITE_REQUEST = 'Write a Cover Letter for this job.'

const jobUrl = (jobId: string) => `/api/jobs/${encodeURIComponent(jobId)}`

/** Every chat change answers with the whole Job Chat, so the page never has to guess what changed. */
async function requestChat(url: string, init: RequestInit | undefined, fallback: string): Promise<JobChat> {
  const response = await fetch(url, init)
  if (!response.ok) throw new Error(await failureMessage(response, fallback))
  return (await response.json()) as JobChat
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body ?? {}),
})

export const api = {
  fetch: (jobId: string) => requestChat(`${jobUrl(jobId)}/chat`, undefined, 'The Job Chat could not be loaded.'),

  /** confirm: "Use this CV". Without it, only the CV the chat uses changes. */
  chooseCv: (jobId: string, cvVersionId: string, confirm = false) =>
    requestChat(`${jobUrl(jobId)}/chat/cv`, json('PUT', { cvVersionId, confirm }), 'That CV could not be chosen.'),

  /** With the real model this takes 10 to 30 seconds. */
  send: (jobId: string, text: string, cvVersionId: string | null) =>
    requestChat(
      `${jobUrl(jobId)}/chat/messages`,
      json('POST', { text, cvVersionId }),
      'The AI could not answer. Try again.',
    ),

  pasteLetter: (jobId: string, text: string) =>
    requestChat(`${jobUrl(jobId)}/chat/pasted-letter`, json('POST', { text }), 'The letter could not be saved.'),

  useLetter: (jobId: string, messageId: string) =>
    requestChat(`${jobUrl(jobId)}/chat/cover-letter`, json('PUT', { messageId }), 'That letter could not be chosen.'),

  markApplied: (jobId: string) =>
    requestChat(`${jobUrl(jobId)}/application`, { method: 'POST' }, 'The Job could not be marked Applied.'),

  undoApplied: (jobId: string) =>
    requestChat(`${jobUrl(jobId)}/application`, { method: 'DELETE' }, 'The Applied mark could not be undone.'),
}

/** One CV Version as the Job page lists it. */
export type CvOption = {
  versionId: string
  cvId: string
  cvName: string
  /** "Frontend CV · v2 (current) · Tweaked for Adyen" */
  label: string
  /** "Frontend CV · v2" */
  short: string
  fileName: string
  note: string
  savedAt: string
}

/** Every version of every CV, newest version first inside each CV. */
export function cvOptions(profile: Profile): CvOption[] {
  return profile.cvs.flatMap((cv) =>
    cv.versions
      .map((version, index) => ({
        versionId: version.id,
        cvId: cv.id,
        cvName: cv.name,
        short: `${cv.name} · v${index + 1}`,
        fileName: version.fileName,
        note: version.note,
        savedAt: version.savedAt,
        label: `${cv.name} · v${index + 1}${version.id === cv.currentVersionId ? ' (current)' : ''}${version.note ? ` · ${version.note}` : ''}`,
      }))
      .reverse(),
  )
}

/** The CV a Job starts on: the current version of the first CV. (Jobs have no Target Role yet.) */
export function startingCv(profile: Profile): string | null {
  return profile.cvs[0]?.currentVersionId ?? null
}

/** A letter as the page shows it: numbered in order, and who wrote it. */
export type Letter = {
  id: string
  number: number
  source: 'ai' | 'pasted'
  body: string
  cvVersionId: string | null
  /** The bubble above the card. */
  intro: string
}

/** Every letter in the chat, numbered from 1, oldest first. */
export function lettersOf(chat: JobChat, cvShort: (versionId: string | null) => string): Letter[] {
  let aiLetters = 0
  return chat.messages
    .filter((m) => m.kind === 'letter')
    .map((m, index) => {
      const source = m.author === 'user' ? 'pasted' : 'ai'
      const intro =
        source === 'pasted'
          ? 'You pasted your own letter.'
          : aiLetters++ === 0
            ? `Here's a first draft based on the posting and your ${cvShort(m.cvVersionId)}.`
            : "Here's a new version."
      return { id: m.id, number: index + 1, source, body: m.text, cvVersionId: m.cvVersionId, intro }
    })
}

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function copyText(text: string): void {
  void navigator.clipboard?.writeText(text)
}
