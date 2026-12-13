import type { Pool } from 'pg'
import type { ModelUsage } from '../ai/model.ts'
import type { ChatMessage } from './job-chat.ts'

export type NewMessage = Omit<ChatMessage, 'createdAt'> & { model?: string; usage?: ModelUsage }

type MessageRow = {
  id: string
  author: ChatMessage['author']
  kind: ChatMessage['kind']
  text: string
  cv_version_id: string | null
  created_at: Date
}

export class ChatRepository {
  constructor(private readonly pool: Pool) {}

  async read(jobId: string): Promise<{ cvVersionId: string | null; messages: ChatMessage[] }> {
    const chat = await this.pool.query<{ cv_version_id: string | null }>(
      'SELECT cv_version_id FROM job_chats WHERE job_id = $1',
      [jobId],
    )
    const messages = await this.pool.query<MessageRow>(
      `SELECT id, author, kind, text, cv_version_id, created_at
       FROM chat_messages WHERE job_id = $1 ORDER BY seq`,
      [jobId],
    )
    return {
      cvVersionId: chat.rows[0]?.cv_version_id ?? null,
      messages: messages.rows.map((row) => ({
        id: row.id,
        author: row.author,
        kind: row.kind,
        text: row.text,
        cvVersionId: row.cv_version_id,
        createdAt: row.created_at.toISOString(),
      })),
    }
  }

  async chooseCv(jobId: string, cvVersionId: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO job_chats (job_id, cv_version_id) VALUES ($1, $2)
       ON CONFLICT (job_id) DO UPDATE SET cv_version_id = EXCLUDED.cv_version_id`,
      [jobId, cvVersionId],
    )
  }

  /**
   * Saves the user's message and the AI's reply together, and remembers the CV they used.
   * All or nothing: a reply is never saved without the message that asked for it.
   */
  async addExchange(jobId: string, cvVersionId: string, messages: NewMessage[]): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `INSERT INTO job_chats (job_id, cv_version_id) VALUES ($1, $2)
         ON CONFLICT (job_id) DO UPDATE SET cv_version_id = EXCLUDED.cv_version_id`,
        [jobId, cvVersionId],
      )
      for (const m of messages) {
        await client.query(
          `INSERT INTO chat_messages
             (id, job_id, author, kind, text, cv_version_id, model,
              input_tokens, output_tokens, cache_read_tokens, cache_write_tokens)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            m.id,
            jobId,
            m.author,
            m.kind,
            m.text,
            m.cvVersionId,
            m.model ?? null,
            m.usage?.inputTokens ?? null,
            m.usage?.outputTokens ?? null,
            m.usage?.cacheReadTokens ?? null,
            m.usage?.cacheWriteTokens ?? null,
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
