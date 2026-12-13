import type { LanguageModel, ModelReply, ModelRequest } from './model.ts'

/**
 * Answers instantly, costs nothing, and always says the same thing for the same input.
 * Used in tests and whenever AI_PROVIDER is not "bedrock".
 */
export class FakeModel implements LanguageModel {
  readonly name = 'fake'

  async reply(request: ModelRequest): Promise<ModelReply> {
    const last = request.turns.at(-1)?.text ?? ''
    const company = /^Company: (.+)$/m.exec(request.context)?.[1] ?? 'your company'
    const text = [
      `Dear ${company} team,`,
      '',
      `This is a placeholder letter from the fake model, answering: "${last.slice(0, 80)}".`,
      'Set AI_PROVIDER=bedrock and an AWS profile to get a real letter.',
      '',
      'Kind regards',
    ].join('\n')
    return {
      text,
      model: this.name,
      usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
    }
  }
}
