/** What the Job page reads about a Job Chat. */

export type ChatMessage = {
  id: string
  author: 'user' | 'ai'
  /** 'message': what the user typed or clicked. 'letter': a reply that is a Cover Letter. 'answer': any other reply. */
  kind: 'message' | 'letter' | 'answer'
  text: string
  /** The CV Version the AI was given for this reply. null if that CV was deleted since. */
  cvVersionId: string | null
  /** ISO timestamp. */
  createdAt: string
}

export type JobChat = {
  jobId: string
  /** The CV Version chosen for this Job, or null before the user picks one. */
  cvVersionId: string | null
  /** Oldest first. */
  messages: ChatMessage[]
  /** "fake" when the free stand-in model answers, so the page can say the letters are not real. */
  model: string
}

/** Longest job ad, CV text, or notes sent to the model, in characters. Far more than any real one. */
export const MAX_CONTEXT_CHARS = 60_000
