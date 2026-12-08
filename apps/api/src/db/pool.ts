import { Pool, types } from 'pg'

// 1082 is PostgreSQL DATE. Keep the calendar day as YYYY-MM-DD.
// A JS Date would invent a time and a timezone, which this column does not have.
types.setTypeParser(1082, (value) => value)

/**
 * Local Node server only. A long-running process can hold a few connections.
 * Lambda must not use this pool: Aurora is meant to pause, and a held
 * connection keeps it awake. The Lambda entry will call the Data API instead,
 * behind the same JobRepository.
 */
export function createPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl, max: 5 })
}

export async function waitForDatabase(pool: Pool): Promise<void> {
  let lastError: unknown
  for (let attempt = 1; attempt <= 20; attempt++) {
    try {
      await pool.query('SELECT 1')
      return
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  throw lastError
}
