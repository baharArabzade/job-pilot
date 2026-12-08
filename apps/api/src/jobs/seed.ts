import type { JobRepository } from './repository.ts'
import type { JobSource } from './fake-source.ts'

/** Refresh the sample Jobs in place. Jobs with other ids are left alone. */
export async function seedSampleJobs(jobs: JobRepository, source: JobSource): Promise<void> {
  await jobs.upsertMany(await source.fetchJobs())
}
