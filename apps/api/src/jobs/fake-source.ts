import type { Job } from './job.ts'
import { sampleJobs } from './sample-jobs.ts'

/** A Job Source the rest of the app can call. Real sources will use the same shape. */
export interface JobSource {
  fetchJobs(): Promise<Job[]>
}

export class FakeJobSource implements JobSource {
  async fetchJobs(): Promise<Job[]> {
    return sampleJobs.map((job) => ({ ...job }))
  }
}
