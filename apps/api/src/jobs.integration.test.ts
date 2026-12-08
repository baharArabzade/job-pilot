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
  await pool?.query('TRUNCATE jobs')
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
