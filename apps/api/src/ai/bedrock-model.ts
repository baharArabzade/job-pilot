import AnthropicBedrock from '@anthropic-ai/bedrock-sdk'
import { ModelError, type LanguageModel, type ModelReply, type ModelRequest } from './model.ts'

type Messages = Pick<AnthropicBedrock['messages'], 'create'>

/**
 * Every reply is JSON in this shape, enforced by the API (structured output), so the page
 * knows whether to draw a letter card or a plain answer without guessing from the text.
 */
const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ['letter', 'answer'] },
    text: { type: 'string' },
  },
  required: ['kind', 'text'],
  additionalProperties: false,
}

export type BedrockOptions = {
  /** An inference profile ID, e.g. "eu.anthropic.claude-sonnet-4-6" (EU-only routing). */
  modelId: string
  region: string
  maxTokens?: number
  /** For tests: a stand-in for client.messages. */
  messages?: Messages
}

/**
 * Claude on Amazon Bedrock, through Anthropic's Bedrock SDK.
 *
 * Credentials are never passed in: the SDK asks the standard AWS credential chain,
 * which reads AWS_PROFILE and ~/.aws, the same way the aws CLI does.
 */
export class BedrockModel implements LanguageModel {
  readonly name: string
  private readonly messages: Messages
  private readonly maxTokens: number

  constructor(options: BedrockOptions) {
    this.name = options.modelId
    this.maxTokens = options.maxTokens ?? 16_000
    this.messages = options.messages ?? new AnthropicBedrock({ awsRegion: options.region }).messages
  }

  async reply(request: ModelRequest): Promise<ModelReply> {
    let response
    try {
      response = await this.messages.create({
        model: this.name,
        max_tokens: this.maxTokens,
        thinking: { type: 'adaptive' },
        output_config: { format: { type: 'json_schema', schema: REPLY_SCHEMA } },
        system: [
          { type: 'text', text: request.instructions },
          // Everything up to and including this block is cached for 5 minutes, so the
          // follow-up messages in a Job Chat re-read the posting and CV at a tenth of the price.
          { type: 'text', text: request.context, cache_control: { type: 'ephemeral' } },
        ],
        messages: request.turns.map((turn) => ({ role: turn.role, content: turn.text })),
      })
    } catch (error) {
      throw bedrockError(error)
    }

    if (response.stop_reason === 'refusal') {
      throw new ModelError('refused', 'The AI declined to answer this one. Try rewording your message.')
    }
    if (response.stop_reason === 'max_tokens') {
      throw new ModelError('too-long', 'The answer was cut off before it finished. Try again.')
    }
    const raw = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('')
    const reply = parseReply(raw)
    if (!reply) throw new ModelError('empty', 'The AI sent back an empty answer. Try again.')

    return {
      ...reply,
      model: this.name,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
    }
  }
}

function parseReply(raw: string): { kind: 'letter' | 'answer'; text: string } | null {
  try {
    const value = JSON.parse(raw) as { kind?: unknown; text?: unknown }
    const text = typeof value.text === 'string' ? value.text.trim() : ''
    if (!text || (value.kind !== 'letter' && value.kind !== 'answer')) return null
    return { kind: value.kind, text }
  } catch {
    return null
  }
}

/**
 * Turns whatever Bedrock or the AWS SDK threw into a ModelError whose message says what really
 * went wrong, with AWS's own words. AWS error messages never contain the prompt, the CV or the ad.
 */
export function bedrockError(error: unknown): ModelError {
  const detail = (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ').trim().slice(0, 300)
  const fail = (message: string) => new ModelError('unavailable', message, { cause: error })

  if (error instanceof AnthropicBedrock.APIError) {
    const status = error.status
    if (status === 401 || status === 403) {
      return fail(`Bedrock refused access (${status}): ${detail}. Check the AWS permissions for Bedrock.`)
    }
    if (status === 404) return fail(`Bedrock cannot use this model (404): ${detail}`)
    if (status === 429) return fail(`Bedrock is limiting requests (429): ${detail}. Wait a minute, then try again.`)
    if (status === undefined) return fail(`Bedrock could not be reached: ${detail}`)
    return fail(`Bedrock failed (${status}): ${detail}`)
  }
  // The AWS SDK throws its own errors before any request is sent, e.g. when there are no credentials.
  const name = error instanceof Error ? error.name : ''
  if (/Credential|Token|Sso/i.test(name) || /credential|profile|sso/i.test(detail)) {
    return fail(`No usable AWS credentials: ${detail}. Sign in again (aws sso login) or check AWS_PROFILE.`)
  }
  return fail(`The AI request failed: ${detail}`)
}
