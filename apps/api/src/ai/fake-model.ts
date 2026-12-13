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
    const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
    if (!asksForLetter(last)) {
      return {
        kind: 'answer',
        text: `(Fake answer.) A real answer about ${company} would come from Claude. You asked: "${last.slice(0, 80)}".`,
        model: this.name,
        usage,
      }
    }
    const text = [
      `Dear ${company} team,`,
      '',
      `This is a placeholder letter from the fake model, answering: "${last.slice(0, 80)}".`,
      'Set AI_PROVIDER=bedrock and an AWS profile to get a real letter.',
      '',
      'Kind regards',
    ].join('\n')
    return { kind: 'letter', text, model: this.name, usage }
  }
}

/** Roughly what the real model decides: a request for a (re)written letter, not a question. */
function asksForLetter(text: string): boolean {
  const question = text.trim().endsWith('?') && !/can you|could you|make|write|rewrite/i.test(text)
  return !question && /letter|rewrite|write|casual|short|formal|mention|tone|longer|again|change|make it|add|remove/i.test(text)
}
