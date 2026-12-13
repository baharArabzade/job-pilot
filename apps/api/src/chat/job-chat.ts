/** What the Job page reads: the Job Chat and, once Applied, the Application. */

export type ChatMessage = {
  id: string
  author: 'user' | 'ai'
  /**
   * 'message': what the user typed or clicked. 'letter': a Cover Letter (author 'ai' when the AI
   * wrote it, 'user' when the user pasted their own). 'answer': any other AI reply.
   * 'cv-switch': the line "Now using …"; its cvVersionId is the CV switched to.
   */
  kind: 'message' | 'letter' | 'answer' | 'cv-switch'
  text: string
  /** The CV Version in use at that moment. null if that CV was deleted since. */
  cvVersionId: string | null
  /** ISO timestamp. */
  createdAt: string
}

export type Application = {
  /** YYYY-MM-DD */
  appliedOn: string
  /** A copy of the Cover Letter as it was when marked Applied; null when there was none. */
  coverLetter: string | null
  cvVersionId: string | null
}

export type JobChat = {
  jobId: string
  /** The CV Version the chat uses for this Job, or null before there is one. */
  cvVersionId: string | null
  /** Step 1 done: the user pressed "Use this CV". */
  cvConfirmed: boolean
  /** Step 2 done: the letter chosen with "Use as Cover Letter". */
  chosenLetterId: string | null
  /** Oldest first. */
  messages: ChatMessage[]
  /** null until the user marks the Job Applied. */
  application: Application | null
  /** "fake" when the free stand-in model answers, so the page can say the letters are not real. */
  model: string
}

/** Longest job ad or CV text sent to the model, in characters. Far more than any real one. */
export const MAX_CONTEXT_CHARS = 60_000
/** Longest chat message the user can send. */
export const MAX_MESSAGE_CHARS = 4_000
/** Longest letter the user can paste. */
export const MAX_PASTED_LETTER_CHARS = 20_000
