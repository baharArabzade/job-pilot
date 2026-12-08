import { readFileSync } from 'node:fs'
import type { Pool } from 'pg'

export async function migrate(pool: Pool): Promise<void> {
  const sql = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
  await pool.query(sql)
}
