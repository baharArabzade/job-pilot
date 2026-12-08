export type Config = {
  port: number
  databaseUrl: string
  testDatabaseUrl: string
}

const defaultDatabaseUrl = 'postgres://jobpilot:jobpilot@localhost:5432/jobpilot'
const defaultTestDatabaseUrl = 'postgres://jobpilot:jobpilot@localhost:5432/jobpilot_test'

export function loadConfig(): Config {
  return {
    port: Number(process.env.API_PORT ?? 3001),
    databaseUrl: process.env.DATABASE_URL ?? defaultDatabaseUrl,
    testDatabaseUrl: process.env.TEST_DATABASE_URL ?? defaultTestDatabaseUrl,
  }
}
