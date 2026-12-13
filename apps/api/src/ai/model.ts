/**
 * The one door the rest of the API uses to talk to an AI model.
 * Two things stand behind it: the real Bedrock model and a fake one for tests and local work
 * without AWS credentials. Code that writes a Cover Letter never knows which one it got.
 */

export type ChatTurn = { role: 'user' | 'assistant'; text: string }

export type ModelRequest = {
  /** Fixed rules for the model: same for every Job, so it can be cached. */
  instructions: string
  /** What this conversation is about: the posting, the CV text, "Not on my CV". */
  context: string
  /** The conversation so far, oldest first; the last turn is the user's. */
  turns: ChatTurn[]
}

export type ModelUsage = {
  inputTokens: number
  outputTokens: number
  /** Tokens read from the prompt cache: billed at about a tenth of the input price. */
  cacheReadTokens: number
  /** Tokens written to the prompt cache: billed at about 1.25x the input price. */
  cacheWriteTokens: number
}

export type ModelReply = {
  /** 'letter' when the reply is a whole Cover Letter (new or rewritten); 'answer' for anything else. */
  kind: 'letter' | 'answer'
  text: string
  /** Which model answered, for example "fake" or "eu.anthropic.claude-sonnet-4-6". */
  model: string
  usage: ModelUsage
}

export interface LanguageModel {
  readonly name: string
  reply(request: ModelRequest): Promise<ModelReply>
}

/** A failure the user can be told about in plain words. The cause stays in the server log. */
export class ModelError extends Error {
  readonly kind: 'unavailable' | 'refused' | 'empty' | 'too-long'
  constructor(kind: ModelError['kind'], message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'ModelError'
    this.kind = kind
  }
}
