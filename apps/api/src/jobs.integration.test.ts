import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import type { Pool } from 'pg'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { migrate } from './db/migrate.ts'
import { createPool } from './db/pool.ts'
import { FakeJobSource } from './jobs/fake-source.ts'
import { prepareLocalDatabase } from './jobs/prepare.ts'
import { sampleJobs } from './jobs/sample-jobs.ts'

let admin: Pool | undefined
let pool: Pool | undefined

beforeAll(async () => {
  const config = loadConfig()
  const databaseName = new URL(config.testDatabaseUrl).pathname.replace(/^\//, '')
  if (!/^[a-z_][a-z0-9_]*$/.test(databaseName)) {
    throw new Error(`Unexpected test database name: ${databaseName}`)
  }

  admin = createPool(config.databaseUrl)
  await admin.query('SELECT 1')
  const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName])
  if (existing.rowCount === 0) {
    await admin.query(`CREATE DATABASE ${databaseName}`)
  }

  pool = createPool(config.testDatabaseUrl)
  await migrate(pool)
})

beforeEach(async () => {
  await pool?.query('TRUNCATE jobs CASCADE')
})

afterAll(async () => {
  await pool?.end()
  await admin?.end()
})

test('lists sample Jobs stored in PostgreSQL', async () => {
  const jobs = await prepareLocalDatabase(requiredPool(), new FakeJobSource())
  const response = await createApp(jobs).request('/api/jobs')

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ jobs: sampleJobs })
})

test('a Job with no posted date sorts after dated Jobs', async () => {
  const jobs = await prepareLocalDatabase(requiredPool(), new FakeJobSource())
  await jobs.upsertMany([
    {
      id: 'undated',
      title: 'Writer',
      company: 'Zed Press',
      location: null,
      url: 'https://example.com/jobs/undated',
      source: 'Sample',
      description: '',
      postedAt: null,
    },
  ])

  const response = await createApp(jobs).request('/api/jobs')
  const body = (await response.json()) as { jobs: { id: string; postedAt: string | null; description: string }[] }
  expect(body.jobs.at(-1)).toMatchObject({ id: 'undated', postedAt: null, description: '' })
})

test('a Manual Job is stored and still listed after another read', async () => {
  const jobs = await prepareLocalDatabase(requiredPool(), new FakeJobSource())
  const app = createApp(jobs)
  const saved = await app.request('/api/jobs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Frontend Engineer',
      company: 'Pasted Co',
      location: 'Rotterdam',
      url: 'https://www.linkedin.com/jobs/view/99',
      description: 'Build the screens. Pasted because LinkedIn is not fetched.',
      postedAt: null,
    }),
  })

  expect(saved.status).toBe(201)
  const again = await app.request('/api/jobs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Frontend Engineer',
      company: 'Pasted Co',
      url: 'https://www.linkedin.com/jobs/view/99',
      description: 'Updated paste.',
    }),
  })
  expect(again.status).toBe(201)

  const listed = await app.request('/api/jobs')
  const body = (await listed.json()) as { jobs: { title: string; source: string; description: string; url: string }[] }
  const matches = body.jobs.filter((job) => job.url === 'https://www.linkedin.com/jobs/view/99')
  expect(matches).toEqual([
    expect.objectContaining({
      title: 'Frontend Engineer',
      source: 'Manual',
      description: 'Updated paste.',
    }),
  ])
})

test('deleting a Job removes that row', async () => {
  const jobs = await prepareLocalDatabase(requiredPool(), new FakeJobSource())
  const app = createApp(jobs)
  const saved = await app.request('/api/jobs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Frontend Engineer',
      company: 'Delete Co',
      url: 'https://example.com/jobs/delete-me',
      description: 'Temporary.',
    }),
  })
  const created = (await saved.json()) as { job: { id: string } }
  expect(created.job.id).toBe('manual:https://example.com/jobs/delete-me')

  const removed = await app.request(`/api/jobs/${encodeURIComponent(created.job.id)}`, { method: 'DELETE' })
  expect(removed.status).toBe(204)

  const listed = await app.request('/api/jobs')
  const body = (await listed.json()) as { jobs: { id: string }[] }
  expect(body.jobs.some((job) => job.id === created.job.id)).toBe(false)

  const missing = await app.request(`/api/jobs/${encodeURIComponent(created.job.id)}`, { method: 'DELETE' })
  expect(missing.status).toBe(404)
})

test('read route returns whatever the reader decided', async () => {
  const jobs = await prepareLocalDatabase(requiredPool(), new FakeJobSource())
  const response = await createApp(jobs, async () => ({
    outcome: 'preview',
    draft: {
      title: 'Frontend Developer',
      company: 'agap2 Netherlands',
      location: 'Rotterdam',
      url: 'https://www.linkedin.com/jobs/view/4498698145/',
      description: 'Build the web app.',
      postedAt: '2026-12-08',
    },
  })).request('/api/jobs/read', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'https://www.linkedin.com/jobs/view/4498698145/' }),
  })

  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ outcome: 'preview', draft: { title: 'Frontend Developer' } })
})

test('seeding again does not duplicate Jobs', async () => {
  const source = new FakeJobSource()
  const jobs = await prepareLocalDatabase(requiredPool(), source)
  await prepareLocalDatabase(requiredPool(), source)

  const response = await createApp(jobs).request('/api/jobs')
  const body = (await response.json()) as { jobs: unknown[] }
  expect(body.jobs).toHaveLength(sampleJobs.length)
})

function requiredPool(): Pool {
  if (!pool) throw new Error('PostgreSQL is not ready for tests')
  return pool
}
