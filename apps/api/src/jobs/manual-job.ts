import { randomUUID } from 'node:crypto'
import type { Job } from './job.ts'

export type JobDraft = {
  title: string
  company: string
  location: string | null
  url: string
  description: string
  postedAt: string | null
}

/** Turn a confirmed Manual Job into a row. The same link updates the same row. */
export function manualJob(input: unknown): Job | null {
  if (!input || typeof input !== 'object') return null
  const body = input as Record<string, unknown>
  const title = clip(body.title, 200)
  const company = clip(body.company, 200)
  const description = clip(body.description, 50_000) ?? ''
  const location = clip(body.location, 200)
  const url = clip(body.url, 2_000) ?? ''
  const postedAt = typeof body.postedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.postedAt) ? body.postedAt : null
  if (!title || !company) return null
  if (!description && !url) return null

  return {
    id: httpUrl(url) ? `manual:${canonical(url)}` : `manual:${randomUUID()}`,
    title,
    company,
    location,
    url,
    source: 'Manual',
    description,
    postedAt,
  }
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.slice(0, max)
}

function httpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function canonical(raw: string): string {
  const url = new URL(raw)
  url.hash = ''
  url.hostname = url.hostname.toLowerCase()
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.slice(0, -1)
  }
  return url.toString()
}
