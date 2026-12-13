import type { Pool, PoolClient } from 'pg'
import type { ModelUsage } from '../ai/model.ts'
import type { Application, ChatMessage, JobChat } from './job-chat.ts'

export type NewMessage = Omit<ChatMessage, 'createdAt'> & { model?: string; usage?: ModelUsage }

type StoredChat = Omit<JobChat, 'jobId' | 'model'>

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

  async read(jobId: string): Promise<StoredChat> {
    const chat = await this.pool.query<{ cv_version_id: string | null; cv_confirmed: boolean; chosen_letter_id: string | null }>(
      'SELECT cv_version_id, cv_confirmed, chosen_letter_id FROM job_chats WHERE job_id = $1',
      [jobId],
    )
    const messages = await this.pool.query<MessageRow>(
      'SELECT id, author, kind, text, cv_version_id, created_at FROM chat_messages WHERE job_id = $1 ORDER BY seq',
      [jobId],
    )
    const applied = await this.pool.query<{ applied_on: string; cover_letter: string | null; cv_version_id: string | null }>(
      "SELECT to_char(applied_on, 'YYYY-MM-DD') AS applied_on, cover_letter, cv_version_id FROM applications WHERE job_id = $1",
      [jobId],
    )
    const row = chat.rows[0]
    const app = applied.rows[0]
    const application: Application | null = app
      ? { appliedOn: app.applied_on, coverLetter: app.cover_letter, cvVersionId: app.cv_version_id }
      : null
    return {
      cvVersionId: row?.cv_version_id ?? null,
      cvConfirmed: row?.cv_confirmed ?? false,
      chosenLetterId: row?.chosen_letter_id ?? null,
      messages: messages.rows.map((m) => ({
        id: m.id,
        author: m.author,
        kind: m.kind,
        text: m.text,
        cvVersionId: m.cv_version_id,
        createdAt: m.created_at.toISOString(),
      })),
      application,
    }
  }

  /** Sets the chat's CV and whether it is confirmed, and adds any messages, all at once. */
  async setCv(jobId: string, cvVersionId: string, confirmed: boolean, messages: NewMessage[] = []): Promise<void> {
    await this.transaction(async (client) => {
      await client.query(
        `INSERT INTO job_chats (job_id, cv_version_id, cv_confirmed) VALUES ($1, $2, $3)
         ON CONFLICT (job_id) DO UPDATE SET cv_version_id = EXCLUDED.cv_version_id, cv_confirmed = EXCLUDED.cv_confirmed`,
        [jobId, cvVersionId, confirmed],
      )
      await insertMessages(client, jobId, messages)
    })
  }

  /**
   * Adds messages together: a reply is never saved without the message that asked for it.
   * chooseLetterId makes one of them the Cover Letter in the same step (a pasted letter).
   */
  async addMessages(jobId: string, messages: NewMessage[], chooseLetterId?: string): Promise<void> {
    await this.transaction(async (client) => {
      await client.query('INSERT INTO job_chats (job_id) VALUES ($1) ON CONFLICT (job_id) DO NOTHING', [jobId])
      await insertMessages(client, jobId, messages)
      if (chooseLetterId) {
        await client.query('UPDATE job_chats SET chosen_letter_id = $2 WHERE job_id = $1', [jobId, chooseLetterId])
      }
    })
  }

  /** Only a letter of this Job's chat can be chosen. Returns false otherwise. */
  async chooseLetter(jobId: string, messageId: string): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE job_chats SET chosen_letter_id = $2
       WHERE job_id = $1 AND EXISTS (SELECT 1 FROM chat_messages WHERE id = $2 AND job_id = $1 AND kind = 'letter')`,
      [jobId, messageId],
    )
    return (result.rowCount ?? 0) > 0
  }

  /** Returns false when the Job was already Applied. */
  async markApplied(jobId: string, coverLetter: string | null, cvVersionId: string | null): Promise<boolean> {
    const result = await this.pool.query(
      `INSERT INTO applications (job_id, cover_letter, cv_version_id) VALUES ($1, $2, $3)
       ON CONFLICT (job_id) DO NOTHING`,
      [jobId, coverLetter, cvVersionId],
    )
    return (result.rowCount ?? 0) > 0
  }

  async undoApplied(jobId: string): Promise<boolean> {
    const result = await this.pool.query('DELETE FROM applications WHERE job_id = $1', [jobId])
    return (result.rowCount ?? 0) > 0
  }

  private async transaction(work: (client: PoolClient) => Promise<void>): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await work(client)
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
}

async function insertMessages(client: PoolClient, jobId: string, messages: NewMessage[]): Promise<void> {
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
}
