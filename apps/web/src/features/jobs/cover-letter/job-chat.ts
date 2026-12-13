import { failureMessage } from '../../../shared/api.ts'

// Same shapes as apps/api/src/chat/job-chat.ts. The web app keeps its own copy.

export type ChatMessage = {
  id: string
  author: 'user' | 'ai'
  kind: 'message' | 'letter' | 'answer'
  text: string
  cvVersionId: string | null
  createdAt: string
}

export type JobChat = {
  jobId: string
  cvVersionId: string | null
  messages: ChatMessage[]
  /** "fake" when the free stand-in model answers. */
  model: string
}

const chatUrl = (jobId: string) => `/api/jobs/${encodeURIComponent(jobId)}/chat`

async function requestChat(url: string, init: RequestInit | undefined, fallback: string): Promise<JobChat> {
  const response = await fetch(url, init)
  if (!response.ok) throw new Error(await failureMessage(response, fallback))
  return (await response.json()) as JobChat
}

function post(method: string, body: unknown): RequestInit {
  return { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
}

export function fetchChat(jobId: string): Promise<JobChat> {
  return requestChat(chatUrl(jobId), undefined, 'The Job Chat could not be loaded.')
}

export function chooseCv(jobId: string, cvVersionId: string): Promise<JobChat> {
  return requestChat(`${chatUrl(jobId)}/cv`, post('PUT', { cvVersionId }), 'That CV could not be chosen.')
}

/** Asks the AI for a Cover Letter. With the real model this takes 10 to 30 seconds. */
export function writeCoverLetter(jobId: string, cvVersionId: string): Promise<JobChat> {
  return requestChat(
    `${chatUrl(jobId)}/cover-letter`,
    post('POST', { cvVersionId }),
    'The Cover Letter could not be written. Try again.',
  )
}
