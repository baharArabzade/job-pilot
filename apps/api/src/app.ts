import { Hono } from 'hono'
import { chatRoutes } from './chat/routes.ts'
import type { ChatService } from './chat/service.ts'
import { manualJob } from './jobs/manual-job.ts'
import { readPosting, type ReadOutcome } from './jobs/read-posting.ts'
import type { JobRepository } from './jobs/repository.ts'
import { profileRoutes } from './profile/routes.ts'
import type { ProfileService } from './profile/service.ts'

export function createApp(
  jobs: JobRepository,
  read: (url: string) => Promise<ReadOutcome> = readPosting,
  profile?: ProfileService,
  chat?: ChatService,
) {
  const app = new Hono()
  if (profile) app.route('/', profileRoutes(profile))
  if (chat) app.route('/', chatRoutes(chat))

  app.get('/api/jobs', async (c) => {
    return c.json({ jobs: await jobs.list() })
  })

  app.post('/api/jobs/read', async (c) => {
    const body = await c.req.json().catch(() => null)
    const url = body && typeof body === 'object' && 'url' in body ? body.url : ''
    if (typeof url !== 'string' || !url.trim()) {
      return c.json({ error: 'Add a link first, or paste the posting text.' }, 400)
    }
    return c.json(await read(url.trim()))
  })

  app.post('/api/jobs', async (c) => {
    const body = await c.req.json().catch(() => null)
    const job = manualJob(body)
    if (!job) {
      return c.json({ error: 'A Manual Job needs a title, a company, and the posting text or a link.' }, 400)
    }
    await jobs.upsertMany([job])
    return c.json({ job }, 201)
  })

  app.delete('/api/jobs/:id', async (c) => {
    const id = c.req.param('id')
    if (!id) return c.json({ error: 'That Job was not found.' }, 404)
    const removed = await jobs.delete(id)
    if (!removed) return c.json({ error: 'That Job was not found.' }, 404)
    return c.body(null, 204)
  })

  app.onError((error, c) => {
    console.error(error)
    return c.json({ error: 'Something went wrong' }, 500)
  })

  return app
}
