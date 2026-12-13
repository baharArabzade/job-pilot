import { serve } from '@hono/node-server'
import { fileURLToPath } from 'node:url'
import { loadConfig } from './config.ts'
import { createPool } from './db/pool.ts'
import { loadEnvFile } from './env.ts'
import { createApp } from './app.ts'
import { BedrockModel } from './ai/bedrock-model.ts'
import { ChatRepository } from './chat/repository.ts'
import { createChatService } from './chat/service.ts'
import { FakeJobSource } from './jobs/fake-source.ts'
import { prepareLocalDatabase } from './jobs/prepare.ts'
import { LocalPdfStore } from './profile/pdf-store.ts'
import { PostgresProfileRepository } from './profile/postgres-repository.ts'
import { createProfileService } from './profile/service.ts'

loadEnvFile(fileURLToPath(new URL('../../../.env', import.meta.url)))

const config = loadConfig()
const pool = createPool(config.databaseUrl)

let jobs
try {
  jobs = await prepareLocalDatabase(pool, new FakeJobSource())
} catch (error) {
  console.error(error)
  console.error('The API needs PostgreSQL. From the repo root: docker compose up -d --wait')
  process.exit(1)
}

const profile = createProfileService(new PostgresProfileRepository(pool), new LocalPdfStore(config.pdfDir))
// Always the real model. If AWS refuses, the page shows that error; there is no stand-in.
const model = new BedrockModel({ modelId: config.ai.coverLetterModel, region: config.ai.region })
console.log(`AI model: ${model.name} in ${config.ai.region}`)
const chat = createChatService({ jobs, profile, chats: new ChatRepository(pool), model })
const app = createApp(jobs, undefined, profile, chat)
const server = serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: '127.0.0.1',
  },
  (info) => {
    console.log(`API http://${info.address}:${info.port}`)
  },
)

async function shutdown() {
  server.close()
  await pool.end()
}

process.on('SIGINT', () => {
  void shutdown()
})
process.on('SIGTERM', () => {
  void shutdown()
})
