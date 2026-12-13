import type { Job } from './job.ts'

export interface JobRepository {
  list(): Promise<Job[]>
  find(id: string): Promise<Job | null>
  count(): Promise<number>
  upsertMany(jobs: Job[]): Promise<void>
  delete(id: string): Promise<boolean>
}
