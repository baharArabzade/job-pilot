import type { Pool } from 'pg'
import type { Job } from './job.ts'
import type { JobRepository } from './repository.ts'

type JobRow = {
  id: string
  title: string
  company: string
  location: string | null
  url: string
  source: string
  description: string
  posted_at: string | null
}

function toJob(row: JobRow): Job {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    url: row.url,
    source: row.source,
    description: row.description,
    postedAt: row.posted_at,
  }
}

export class PostgresJobRepository implements JobRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<Job[]> {
    const result = await this.pool.query<JobRow>(
      `SELECT id, title, company, location, url, source, description, posted_at
       FROM jobs
       ORDER BY posted_at DESC NULLS LAST, company ASC, title ASC`,
    )
    return result.rows.map(toJob)
  }

  async find(id: string): Promise<Job | null> {
    const result = await this.pool.query<JobRow>(
      'SELECT id, title, company, location, url, source, description, posted_at FROM jobs WHERE id = $1',
      [id],
    )
    return result.rows[0] ? toJob(result.rows[0]) : null
  }

  async count(): Promise<number> {
    const result = await this.pool.query<{ count: number }>('SELECT count(*)::int AS count FROM jobs')
    return Number(result.rows[0]?.count ?? 0)
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.pool.query('DELETE FROM jobs WHERE id = $1', [id])
    return (result.rowCount ?? 0) > 0
  }

  async upsertMany(jobs: Job[]): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      for (const job of jobs) {
        await client.query(
          `INSERT INTO jobs (id, title, company, location, url, source, description, posted_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO UPDATE SET
             title = EXCLUDED.title,
             company = EXCLUDED.company,
             location = EXCLUDED.location,
             url = EXCLUDED.url,
             source = EXCLUDED.source,
             description = EXCLUDED.description,
             posted_at = EXCLUDED.posted_at`,
          [
            job.id,
            job.title,
            job.company,
            job.location,
            job.url,
            job.source,
            job.description,
            job.postedAt,
          ],
        )
      }
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
}
