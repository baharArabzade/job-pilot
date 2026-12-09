import { fileURLToPath } from 'node:url'

export type Config = {
  port: number
  /** Folder for the CV PDFs. Replaced by an S3 bucket on AWS. */
  pdfDir: string
  databaseUrl: string
  testDatabaseUrl: string
}

const defaultDatabaseUrl = 'postgres://jobpilot:jobpilot@localhost:5432/jobpilot'
const defaultTestDatabaseUrl = 'postgres://jobpilot:jobpilot@localhost:5432/jobpilot_test'

export function loadConfig(): Config {
  return {
    port: Number(process.env.API_PORT ?? 3001),
    pdfDir: process.env.PDF_DIR ?? fileURLToPath(new URL('../../../.data/pdfs', import.meta.url)),
    databaseUrl: process.env.DATABASE_URL ?? defaultDatabaseUrl,
    testDatabaseUrl: process.env.TEST_DATABASE_URL ?? defaultTestDatabaseUrl,
  }
}
