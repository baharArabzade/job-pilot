import { fileURLToPath } from 'node:url'

export type Config = {
  port: number
  /** Folder for the CV PDFs. Replaced by an S3 bucket on AWS. */
  pdfDir: string
  databaseUrl: string
  testDatabaseUrl: string
  ai: AiConfig
}

/**
 * Which AI answers, and where. No credentials here: Bedrock finds them through
 * the AWS credential chain (set AWS_PROFILE to use a named profile from ~/.aws).
 */
export type AiConfig = {
  /** "bedrock" calls Claude on AWS and costs money; anything else uses the free fake model. */
  provider: 'bedrock' | 'fake'
  region: string
  coverLetterModel: string
}

const defaultDatabaseUrl = 'postgres://jobpilot:jobpilot@localhost:5432/jobpilot'
const defaultTestDatabaseUrl = 'postgres://jobpilot:jobpilot@localhost:5432/jobpilot_test'

export function loadConfig(): Config {
  return {
    port: Number(process.env.API_PORT ?? 3001),
    pdfDir: process.env.PDF_DIR ?? fileURLToPath(new URL('../../../.data/pdfs', import.meta.url)),
    databaseUrl: process.env.DATABASE_URL ?? defaultDatabaseUrl,
    testDatabaseUrl: process.env.TEST_DATABASE_URL ?? defaultTestDatabaseUrl,
    ai: {
      provider: process.env.AI_PROVIDER === 'bedrock' ? 'bedrock' : 'fake',
      region: process.env.BEDROCK_REGION ?? 'eu-central-1',
      coverLetterModel: process.env.COVER_LETTER_MODEL ?? 'eu.anthropic.claude-sonnet-4-6',
    },
  }
}
