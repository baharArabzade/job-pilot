import { Hono } from 'hono'
import type { JobRepository } from './jobs/repository.ts'

export function createApp(jobs: JobRepository) {
  const app = new Hono()

  app.get('/api/jobs', async (c) => {
    return c.json({ jobs: await jobs.list() })
  })

  app.onError((error, c) => {
    console.error(error)
    return c.json({ error: 'Something went wrong' }, 500)
  })

  return app
}
