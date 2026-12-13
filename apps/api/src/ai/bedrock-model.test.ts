import { expect, test, vi } from 'vitest'
import AnthropicBedrock from '@anthropic-ai/bedrock-sdk'
import { BedrockModel } from './bedrock-model.ts'
import { ModelError } from './model.ts'

/** The shape Bedrock sent back for a real letter, trimmed. */
function recordedReply(overrides: Record<string, unknown> = {}) {
  return {
    id: 'msg_bdrk_01',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-4-6',
    content: [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'text', text: JSON.stringify({ kind: 'letter', text: 'Dear Northwind team,\n\nI build web apps.\n\nBahar' }) },
    ],
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 40, output_tokens: 300, cache_creation_input_tokens: 2100, cache_read_input_tokens: 0 },
    ...overrides,
  }
}

const request = {
  instructions: 'rules',
  context: 'Company: Northwind',
  turns: [{ role: 'user' as const, text: 'Write a Cover Letter for this job.' }],
}

test('sends rules, cached context and the chat; returns the letter text and token counts', async () => {
  const create = vi.fn(async () => recordedReply())
  const model = new BedrockModel({ modelId: 'eu.anthropic.claude-sonnet-4-6', region: 'eu-central-1', messages: { create } as never })

  const reply = await model.reply(request)

  expect(reply).toEqual({
    kind: 'letter',
    text: 'Dear Northwind team,\n\nI build web apps.\n\nBahar',
    model: 'eu.anthropic.claude-sonnet-4-6',
    usage: { inputTokens: 40, outputTokens: 300, cacheReadTokens: 0, cacheWriteTokens: 2100 },
  })
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      model: 'eu.anthropic.claude-sonnet-4-6',
      system: [
        { type: 'text', text: 'rules' },
        { type: 'text', text: 'Company: Northwind', cache_control: { type: 'ephemeral' } },
      ],
      messages: [{ role: 'user', content: 'Write a Cover Letter for this job.' }],
      output_config: { format: expect.objectContaining({ type: 'json_schema' }) },
    }),
  )
})

test('a reply that is not the agreed JSON counts as empty', async () => {
  const create = vi.fn(async () => recordedReply({ content: [{ type: 'text', text: 'Dear team, plain text' }] }))
  const model = new BedrockModel({ modelId: 'm', region: 'r', messages: { create } as never })

  await expect(model.reply(request)).rejects.toMatchObject({ kind: 'empty' })
})

test.each([
  ['refusal', 'refused'],
  ['max_tokens', 'too-long'],
])('a %s stop becomes a plain "%s" error', async (stop_reason, kind) => {
  const create = vi.fn(async () => recordedReply({ stop_reason }))
  const model = new BedrockModel({ modelId: 'm', region: 'r', messages: { create } as never })

  await expect(model.reply(request)).rejects.toMatchObject({ kind })
})

test('an empty reply is an error, not an empty letter', async () => {
  const create = vi.fn(async () => recordedReply({ content: [] }))
  const model = new BedrockModel({ modelId: 'm', region: 'r', messages: { create } as never })

  await expect(model.reply(request)).rejects.toMatchObject({ kind: 'empty' })
})

test.each([
  [403, 'AccessDeniedException: not allowed', /^Bedrock refused access \(403\): .*AccessDeniedException/],
  [404, 'Model use case details have not been submitted', /^Bedrock cannot use this model \(404\): .*use case details/],
  [429, 'ThrottlingException', /^Bedrock is limiting requests \(429\)/],
  [500, 'InternalServerException', /^Bedrock failed \(500\)/],
])('a Bedrock %s says so, in AWS\'s own words, with no prompt text in it', async (status, awsMessage, expected) => {
  const create = vi.fn(async () => {
    throw new AnthropicBedrock.APIError(status, undefined, awsMessage, undefined)
  })
  const model = new BedrockModel({ modelId: 'm', region: 'r', messages: { create } as never })

  const error = await model.reply(request).catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ModelError)
  expect((error as Error).message).toMatch(expected)
  expect((error as Error).message).not.toContain('Northwind')
})

test('missing AWS credentials are a clear error too, not a crash', async () => {
  const create = vi.fn(async () => {
    throw Object.assign(new Error('Could not load credentials from any providers'), { name: 'CredentialsProviderError' })
  })
  const model = new BedrockModel({ modelId: 'm', region: 'r', messages: { create } as never })

  await expect(model.reply(request)).rejects.toThrow(/^No usable AWS credentials: Could not load credentials/)
})
