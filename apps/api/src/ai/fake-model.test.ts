import { expect, test } from 'vitest'
import { FakeModel } from './fake-model.ts'

test('the fake model answers for free and names the company', async () => {
  const reply = await new FakeModel().reply({
    instructions: 'rules',
    context: 'Job: Engineer\nCompany: Northwind',
    turns: [{ role: 'user', text: 'Write a Cover Letter for this job.' }],
  })

  expect(reply.model).toBe('fake')
  expect(reply.text).toMatch(/^Dear Northwind team,/)
  expect(reply.kind).toBe('letter')
  expect(reply.usage.outputTokens).toBe(0)
})

test('a question gets an answer, not a letter', async () => {
  const reply = await new FakeModel().reply({
    instructions: 'rules',
    context: 'Company: Northwind',
    turns: [{ role: 'user', text: 'What does this team care about most?' }],
  })

  expect(reply.kind).toBe('answer')
})
