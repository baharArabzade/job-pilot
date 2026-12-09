import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Where the PDF files live. The database keeps the rest of a CV Version; the file
 * itself goes here, under the version's id. Today this is a local folder. On AWS the
 * same interface will be backed by S3, so nothing above this file has to change.
 */
export interface PdfStore {
  put(key: string, bytes: Uint8Array): Promise<void>
  get(key: string): Promise<Uint8Array<ArrayBuffer> | null>
  delete(key: string): Promise<void>
}

export class LocalPdfStore implements PdfStore {
  constructor(private readonly dir: string) {}

  async put(key: string, bytes: Uint8Array): Promise<void> {
    await mkdir(this.dir, { recursive: true })
    await writeFile(this.pathFor(key), bytes)
  }

  async get(key: string): Promise<Uint8Array<ArrayBuffer> | null> {
    try {
      return await readFile(this.pathFor(key))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true })
  }

  /** Keys are ids we generate, but the check keeps an odd key from leaving the folder. */
  private pathFor(key: string): string {
    if (!/^[A-Za-z0-9-]+$/.test(key)) throw new Error(`Unexpected PDF key: ${key}`)
    return join(this.dir, `${key}.pdf`)
  }
}
