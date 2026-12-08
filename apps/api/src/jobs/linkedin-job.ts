import { htmlToMarkdown } from './html-text.ts'
import type { JobDraft } from './manual-job.ts'

/** LinkedIn answers this guest page for one job id, and answers 429 to the normal /jobs/view page. */
export function linkedInGuestUrl(page: URL): string | null {
  const id = linkedInJobId(page)
  return id ? `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${id}` : null
}

export function isLinkedInHost(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  return host === 'linkedin.com' || host.endsWith('.linkedin.com') || host === 'lnkd.in'
}

export function linkedInJobId(url: URL): string | null {
  if (!isLinkedInHost(url)) return null
  const match =
    /\/jobs\/view\/(?:.*-)?(\d+)\/?$/.exec(url.pathname) ?? /\/jobPosting\/(\d+)\/?$/.exec(url.pathname)
  return match?.[1] ?? null
}

/** A browser-like agent. The short name "job-pilot" is what LinkedIn answers with 429. */
export const LINKEDIN_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export function linkedInJobFromHtml(html: string, pageUrl: string): JobDraft | null {
  const title = field(html, /<h2[^>]*top-card-layout__title[^>]*>([\s\S]*?)<\/h2>/i)
  const company = field(html, /topcard__org-name-link[^>]*>([\s\S]*?)<\/a>/i)
  if (!title || !company) return null
  const location = field(html, /topcard__flavor--bullet[^>]*>([\s\S]*?)<\/span>/i)
  const posted = field(html, /posted-time-ago__text[^>]*>([\s\S]*?)<\/span>/i)
  const description = markdownField(html, /show-more-less-html__markup[^>]*>([\s\S]*?)<\/div>/i)
  return {
    title,
    company,
    location,
    url: pageUrl,
    description: description ?? '',
    postedAt: postedDayFromRelative(posted ?? ''),
  }
}

/** "3 hours ago" and "2 days ago" are the only posted fact LinkedIn puts on the guest page. */
export function postedDayFromRelative(label: string, now = new Date()): string | null {
  const text = label.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!text) return null
  if (/just now|moment ago|today|\bhours?\b|\bminutes?\b|\bseconds?\b/.test(text)) return isoDay(now)
  const days = /^(\d+)\s+days? ago$/.exec(text)
  if (days) return isoDay(shiftDays(now, -Number(days[1])))
  const weeks = /^(\d+)\s+weeks? ago$/.exec(text)
  if (weeks) return isoDay(shiftDays(now, -7 * Number(weeks[1])))
  const months = /^(\d+)\s+months? ago$/.exec(text)
  if (months) return isoDay(shiftDays(now, -30 * Number(months[1])))
  return null
}

function field(html: string, pattern: RegExp): string | null {
  return markdownField(html, pattern)?.replace(/\n+/g, ' ') ?? null
}

function markdownField(html: string, pattern: RegExp): string | null {
  const match = pattern.exec(html)
  if (!match?.[1]) return null
  const text = htmlToMarkdown(match[1])
  return text || null
}

function shiftDays(now: Date, days: number): Date {
  const date = new Date(now)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date
}

function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
