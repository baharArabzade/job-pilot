/**
 * One real Cover Letter from Bedrock, then one follow-up, using your own data from the
 * local database. Prints the letters, the tokens, and what the two calls cost.
 *
 *   AI_PROVIDER=bedrock npx tsx scripts/try-cover-letter.ts [job id]
 *
 * Costs real money (a few cents). Uses AWS_PROFILE / ~/.aws for credentials.
 */
import { fileURLToPath } from 'node:url'
import { BedrockModel } from '../src/ai/bedrock-model.ts'
import { COVER_LETTER_INSTRUCTIONS, WRITE_COVER_LETTER, coverLetterContext } from '../src/ai/cover-letter-prompt.ts'
import type { ChatTurn, ModelUsage } from '../src/ai/model.ts'
import { loadConfig } from '../src/config.ts'
import { createPool } from '../src/db/pool.ts'
import { loadEnvFile } from '../src/env.ts'
import { LocalPdfStore } from '../src/profile/pdf-store.ts'
import { pdfText } from '../src/profile/pdf-text.ts'

loadEnvFile(fileURLToPath(new URL('../../../.env', import.meta.url)))
const config = loadConfig()
if (config.ai.provider !== 'bedrock') {
  console.error('This script calls the real model. Run it with AI_PROVIDER=bedrock.')
  process.exit(1)
}

/**
 * Sonnet 4.6 on Bedrock through the EU regional profile, USD per million tokens:
 * list price plus the 10% regional premium. Check aws.amazon.com/bedrock/pricing.
 */
const PRICE = { input: 3.3, output: 16.5, cacheWrite: 3.3 * 1.25, cacheRead: 3.3 * 0.1 }
function cost(u: ModelUsage): number {
  const dollars =
    u.inputTokens * PRICE.input +
    u.outputTokens * PRICE.output +
    u.cacheWriteTokens * PRICE.cacheWrite +
    u.cacheReadTokens * PRICE.cacheRead
  return dollars / 1e6
}

const pool = createPool(config.databaseUrl)
const jobId = process.argv[2] ?? 'manual:https://jobs-in.nl/jobs/353949'
const jobRows = await pool.query('SELECT title, company, location, description FROM jobs WHERE id = $1', [jobId])
const cvRows = await pool.query(
  'SELECT name, current_version_id AS version FROM cvs WHERE current_version_id IS NOT NULL ORDER BY id LIMIT 1',
)
const noteRows = await pool.query('SELECT not_on_my_cv FROM profile_notes')
await pool.end()
const job = jobRows.rows[0]
const cv = cvRows.rows[0]
const notes: string = noteRows.rows[0]?.not_on_my_cv ?? ''
if (!job || !cv) throw new Error('Need a Job and a CV in the local database.')

const bytes = await new LocalPdfStore(config.pdfDir).get(cv.version)
if (!bytes) throw new Error('The CV PDF is missing.')
const context = coverLetterContext({ job, cvText: await pdfText(bytes), notOnMyCv: notes })

const model = new BedrockModel({ modelId: config.ai.coverLetterModel, region: config.ai.region })
const turns: ChatTurn[] = [{ role: 'user', text: WRITE_COVER_LETTER }]
console.log(`${job.title} at ${job.company} · CV "${cv.name}" · ${model.name}\n`)

let total = 0
for (const followUp of [null, 'Make it a bit shorter and more casual.']) {
  if (followUp) turns.push({ role: 'user', text: followUp })
  const started = Date.now()
  const reply = await model.reply({ instructions: COVER_LETTER_INSTRUCTIONS, context, turns })
  turns.push({ role: 'assistant', text: reply.text })
  total += cost(reply.usage)
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`── ${followUp ?? WRITE_COVER_LETTER} ──\n\n${reply.text}\n`)
  console.log(`   ${seconds}s · tokens`, reply.usage, `· $${cost(reply.usage).toFixed(4)}\n`)
}
console.log(`Total for both calls: $${total.toFixed(4)}`)
