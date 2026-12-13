import AnthropicBedrock from '@anthropic-ai/bedrock-sdk'
import { ModelError, type LanguageModel, type ModelReply, type ModelRequest } from './model.ts'

type Messages = Pick<AnthropicBedrock['messages'], 'create'>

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
        system: [
          { type: 'text', text: request.instructions },
          // Everything up to and including this block is cached for 5 minutes, so the
          // follow-up messages in a Job Chat re-read the posting and CV at a tenth of the price.
          { type: 'text', text: request.context, cache_control: { type: 'ephemeral' } },
        ],
        messages: request.turns.map((turn) => ({ role: turn.role, content: turn.text })),
      })
    } catch (error) {
      if (error instanceof AnthropicBedrock.APIError) {
        throw new ModelError('unavailable', 'The AI could not answer right now. Try again in a moment.', {
          cause: new Error(`Bedrock ${error.status ?? 'connection'} error: ${error.message}`),
        })
      }
      throw error
    }

    if (response.stop_reason === 'refusal') {
      throw new ModelError('refused', 'The AI declined to answer this one. Try rewording your message.')
    }
    if (response.stop_reason === 'max_tokens') {
      throw new ModelError('too-long', 'The answer was cut off before it finished. Try again.')
    }
    const text = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('')
      .trim()
    if (!text) throw new ModelError('empty', 'The AI sent back an empty answer. Try again.')

    return {
      text,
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
