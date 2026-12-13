import { Hono, type Context } from 'hono'
import type { ChatResult, ChatService } from './service.ts'

export function chatRoutes(chat: ChatService) {
  const app = new Hono()

  const send = (c: Context, result: ChatResult) =>
    result.ok ? c.json(result.chat) : c.json({ error: result.error }, result.status)

  app.get('/api/jobs/:jobId/chat', async (c) => send(c, await chat.getChat(c.req.param('jobId'))))

  // Picks the CV Version for this Job without asking the AI anything.
  app.put('/api/jobs/:jobId/chat/cv', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { cvVersionId?: unknown } | null
    const cvVersionId = typeof body?.cvVersionId === 'string' ? body.cvVersionId : ''
    if (!cvVersionId) return c.json({ error: 'Choose a CV first.' }, 400)
    return send(c, await chat.chooseCv(c.req.param('jobId'), cvVersionId))
  })

  // "Write a Cover Letter": one model call. Can take 10 to 30 seconds with the real model.
  app.post('/api/jobs/:jobId/chat/cover-letter', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { cvVersionId?: unknown } | null
    const cvVersionId = typeof body?.cvVersionId === 'string' ? body.cvVersionId : ''
    if (!cvVersionId) return c.json({ error: 'Choose a CV first.' }, 400)
    return send(c, await chat.writeCoverLetter(c.req.param('jobId'), cvVersionId))
  })

  return app
}
