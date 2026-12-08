import type { Pool } from 'pg'
import { migrate } from '../db/migrate.ts'
import { waitForDatabase } from '../db/pool.ts'
import type { JobSource } from './fake-source.ts'
import { PostgresJobRepository } from './postgres-repository.ts'
import { seedSampleJobs } from './seed.ts'

export async function prepareLocalDatabase(pool: Pool, source: JobSource): Promise<PostgresJobRepository> {
  await waitForDatabase(pool)
  await migrate(pool)
  const jobs = new PostgresJobRepository(pool)
  await seedSampleJobs(jobs, source)
  return jobs
}
