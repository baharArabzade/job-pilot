import { Hono, type Context } from 'hono'
import type { ChatResult, ChatService } from './service.ts'

/** Every route answers with the whole Job Chat, so the page never has to guess what changed. */
export function chatRoutes(chat: ChatService) {
  const app = new Hono()

  const send = (c: Context, result: ChatResult) =>
    result.ok ? c.json(result.chat) : c.json({ error: result.error }, result.status)

  const body = async (c: Context) =>
    ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>
  const text = (value: unknown) => (typeof value === 'string' ? value : '')

  app.get('/api/jobs/:jobId/chat', async (c) => send(c, await chat.getChat(c.req.param('jobId'))))

  // Picks the CV Version for this Job. { confirm: true } is "Use this CV".
  app.put('/api/jobs/:jobId/chat/cv', async (c) => {
    const b = await body(c)
    const cvVersionId = text(b.cvVersionId)
    if (!cvVersionId) return c.json({ error: 'Choose a CV first.' }, 400)
    return send(c, await chat.chooseCv(c.req.param('jobId'), cvVersionId, b.confirm === true))
  })

  // A message to the AI. One model call: 10 to 30 seconds with the real model.
  app.post('/api/jobs/:jobId/chat/messages', async (c) => {
    const b = await body(c)
    return send(c, await chat.send(c.req.param('jobId'), text(b.text), text(b.cvVersionId) || undefined))
  })

  app.post('/api/jobs/:jobId/chat/pasted-letter', async (c) => {
    const b = await body(c)
    return send(c, await chat.pasteLetter(c.req.param('jobId'), text(b.text)))
  })

  // "Use as Cover Letter".
  app.put('/api/jobs/:jobId/chat/cover-letter', async (c) => {
    const b = await body(c)
    return send(c, await chat.chooseLetter(c.req.param('jobId'), text(b.messageId)))
  })

  app.post('/api/jobs/:jobId/application', async (c) => send(c, await chat.markApplied(c.req.param('jobId'))))
  app.delete('/api/jobs/:jobId/application', async (c) => send(c, await chat.undoApplied(c.req.param('jobId'))))

  return app
}
