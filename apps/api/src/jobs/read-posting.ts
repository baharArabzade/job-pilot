import { lookup } from 'node:dns/promises'
import https from 'node:https'
import {
  isLinkedInHost,
  LINKEDIN_USER_AGENT,
  linkedInGuestUrl,
  linkedInJobFromHtml,
} from './linkedin-job.ts'
import { htmlToMarkdown } from './html-text.ts'
import type { JobDraft } from './manual-job.ts'
import { publicPageUrl, UnreadableLink, type LookupHost } from './public-url.ts'

export type ReadOutcome =
  | { outcome: 'preview'; draft: JobDraft }
  | { outcome: 'need-paste'; message: string }

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>

export type ReaderDeps = {
  fetch?: FetchLike
  lookupHost?: LookupHost
}

const PASTE_INDEED = 'Indeed links cannot be read from here. Paste the posting text instead.'

/**
 * Read one pasted link into the main-page Job fields.
 * A LinkedIn /jobs/view/ link is read from LinkedIn's public guest job page.
 * A known hiring-platform URL uses that platform's public JSON. Anything else
 * is read from schema.org JobPosting on the page. When none of that works, the
 * user pastes the text.
 * The model layer (reading a page that has no JobPosting) waits until Bedrock is available.
 */
export async function readPosting(raw: string, deps: ReaderDeps = {}): Promise<ReadOutcome> {
  const fetchImpl = deps.fetch ?? fetch
  const lookupHost = deps.lookupHost ?? lookupAddresses
  let page: URL
  try {
    page = new URL(raw.trim())
  } catch {
    return { outcome: 'need-paste', message: 'That link is not a web address. Paste the posting text instead.' }
  }
  if (page.protocol === 'http:' || page.protocol === 'https:') {
    if (isIndeed(page)) return { outcome: 'need-paste', message: PASTE_INDEED }
    // Node's fetch uses HTTP/2. LinkedIn answers that with 429 and answers HTTP/1.1 with the job.
    if (isLinkedInHost(page)) return readLinkedInJob(page, deps.fetch ?? fetchOverHttp1, lookupHost)
  }
  try {
    page = await publicPageUrl(raw, lookupHost)
  } catch (error) {
    if (error instanceof UnreadableLink) return { outcome: 'need-paste', message: error.message }
    return { outcome: 'need-paste', message: 'This page could not be read. Paste the posting text instead.' }
  }

  const ats = atsTarget(page)
  if (ats) {
    const draft = await readJson(ats.url, fetchImpl, lookupHost).then((data) => (data ? ats.toDraft(data, page.href) : null))
    if (draft) return { outcome: 'preview', draft }
  }

  const pageText = await readText(page.href, fetchImpl, lookupHost)
  if (pageText === 'blocked') {
    return { outcome: 'need-paste', message: 'That page blocked the read. Paste the posting text instead.' }
  }
  if (!pageText) {
    return { outcome: 'need-paste', message: 'This page could not be read. Paste the posting text instead.' }
  }
  const draft = jobPostingFromHtml(pageText, page.href)
  if (!draft) {
    return {
      outcome: 'need-paste',
      message: 'This page has no posting the app can read. Paste the posting text instead.',
    }
  }
  return { outcome: 'preview', draft }
}

async function lookupAddresses(hostname: string): Promise<string[]> {
  try {
    const records = await lookup(hostname, { all: true, verbatim: true })
    return records.map((record) => record.address)
  } catch {
    return []
  }
}

function isIndeed(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  return host === 'indeed.com' || host.endsWith('.indeed.com') || /(^|\.)indeed\.[a-z.]+$/.test(host)
}

async function readLinkedInJob(page: URL, fetchImpl: FetchLike, lookupHost: LookupHost): Promise<ReadOutcome> {
  const guest = linkedInGuestUrl(page)
  if (!guest) {
    return {
      outcome: 'need-paste',
      message: 'That LinkedIn link is not a job page. Use a link like linkedin.com/jobs/view/123, or paste the posting text.',
    }
  }
  const html = await readText(guest, fetchImpl, lookupHost, LINKEDIN_USER_AGENT)
  if (html === 'blocked') {
    return {
      outcome: 'need-paste',
      message: 'LinkedIn blocked this read. Wait a minute and try the link again, or paste the posting text.',
    }
  }
  const draft = html ? linkedInJobFromHtml(html, page.href) : null
  if (!draft) {
    return { outcome: 'need-paste', message: 'This LinkedIn job could not be read. Paste the posting text instead.' }
  }
  return { outcome: 'preview', draft }
}

type AtsTarget = {
  url: string
  toDraft: (data: unknown, pageUrl: string) => JobDraft | null
}

function atsTarget(page: URL): AtsTarget | null {
  const host = page.hostname.toLowerCase()
  const parts = page.pathname.split('/').filter(Boolean)

  if (/^(job-boards|boards)(\.eu)?\.greenhouse\.io$/.test(host) && parts[1] === 'jobs' && parts[0] && parts[2]) {
    const board = parts[0]
    return {
      url: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${encodeURIComponent(parts[2])}`,
      toDraft: (data, pageUrl) => fromGreenhouse(data, pageUrl, board),
    }
  }

  if (/^jobs(\.eu)?\.lever\.co$/.test(host) && parts[0] && parts[1]) {
    const company = parts[0]
    const apiHost = host.includes('.eu.') ? 'api.eu.lever.co' : 'api.lever.co'
    return {
      url: `https://${apiHost}/v0/postings/${encodeURIComponent(company)}/${encodeURIComponent(parts[1])}`,
      toDraft: (data, pageUrl) => fromLever(data, pageUrl, company),
    }
  }

  if (host === 'jobs.ashbyhq.com' && parts[0] && parts[1]) {
    const board = parts[0]
    return {
      url: `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}`,
      toDraft: (data, pageUrl) => fromAshby(data, pageUrl, board, parts[1]),
    }
  }

  if (host.endsWith('.recruitee.com') && parts[0] === 'o' && parts[1]) {
    const company = host.slice(0, -'.recruitee.com'.length)
    return {
      url: `https://${host}/api/offers/`,
      toDraft: (data, pageUrl) => fromRecruitee(data, pageUrl, company, parts[1]),
    }
  }

  if (host === 'jobs.smartrecruiters.com' && parts[0] && parts[1]) {
    const id = /^(\d+)-/.exec(parts[1])?.[1] ?? parts[1]
    return {
      url: `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(parts[0])}/postings/${encodeURIComponent(id)}`,
      toDraft: (data, pageUrl) => fromSmartRecruiters(data, pageUrl),
    }
  }

  return null
}

async function readJson(url: string, fetchImpl: FetchLike, lookupHost: LookupHost): Promise<unknown | null> {
  const text = await readText(url, fetchImpl, lookupHost)
  if (!text || text === 'blocked') return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

async function readText(
  url: string,
  fetchImpl: FetchLike,
  lookupHost: LookupHost,
  userAgent = 'job-pilot',
): Promise<string | 'blocked' | null> {
  let current: URL
  try {
    current = await publicPageUrl(url, lookupHost)
  } catch {
    return null
  }

  for (let hop = 0; hop < 3; hop++) {
    let response: Response
    try {
      response = await fetchImpl(current.href, {
        redirect: 'manual',
        signal: AbortSignal.timeout(8_000),
        headers: {
          accept: 'text/html, application/json',
          'accept-language': 'en-US,en;q=0.9',
          'user-agent': userAgent,
        },
      })
    } catch {
      return null
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      if (!location) return null
      try {
        current = await publicPageUrl(new URL(location, current).href, lookupHost)
      } catch {
        return null
      }
      continue
    }
    if (response.status === 403 || response.status === 429) return 'blocked'
    if (!response.ok) return null
    const text = await textLimited(response, 2_000_000)
    if (text == null) return null
    if (/captcha|security check|just a moment/i.test(text.slice(0, 4_000))) return 'blocked'
    return text
  }
  return null
}

/** One pasted LinkedIn job. HTTP/1.1 on purpose: the same URL over HTTP/2 comes back 429. */
function fetchOverHttp1(url: string, init?: RequestInit): Promise<Response> {
  const headers = init?.headers
  const headerRecord: Record<string, string> = {}
  if (headers && typeof headers === 'object' && !Array.isArray(headers) && !(headers instanceof Headers)) {
    for (const [key, value] of Object.entries(headers)) headerRecord[key] = value
  }
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: headerRecord }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () => {
        const responseHeaders = new Headers()
        for (const [key, value] of Object.entries(res.headers)) {
          if (typeof value === 'string') responseHeaders.set(key, value)
          else if (Array.isArray(value)) responseHeaders.set(key, value.join(', '))
        }
        resolve(new Response(Buffer.concat(chunks), { status: res.statusCode ?? 0, headers: responseHeaders }))
      })
    })
    req.setTimeout(8_000, () => {
      req.destroy(new Error('timeout'))
    })
    req.on('error', reject)
    init?.signal?.addEventListener('abort', () => req.destroy(), { once: true })
  })
}

async function textLimited(response: Response, maxBytes: number): Promise<string | null> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    all.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(all)
}

export function jobPostingFromHtml(html: string, pageUrl: string): JobDraft | null {
  const scripts = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
  for (const script of scripts) {
    let data: unknown
    try {
      data = JSON.parse(script[1] ?? '') as unknown
    } catch {
      continue
    }
    const posting = findJobPosting(data)
    if (!posting) continue
    const draft = fromJobPosting(posting, pageUrl)
    if (draft) return draft
  }
  return null
}

function findJobPosting(data: unknown): Record<string, unknown> | null {
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findJobPosting(item)
      if (found) return found
    }
    return null
  }
  if (!data || typeof data !== 'object') return null
  const record = data as Record<string, unknown>
  if (isJobPosting(record['@type'])) return record
  if (Array.isArray(record['@graph'])) return findJobPosting(record['@graph'])
  return null
}

function isJobPosting(type: unknown): boolean {
  if (typeof type === 'string') return type === 'JobPosting' || type.endsWith('/JobPosting')
  return Array.isArray(type) && type.some((item) => isJobPosting(item))
}

function fromJobPosting(posting: Record<string, unknown>, pageUrl: string): JobDraft | null {
  const title = text(posting.title)
  const company = organizationName(posting.hiringOrganization)
  if (!title || !company) return null
  const remote = posting.jobLocationType === 'TELECOMMUTE'
  return {
    title,
    company,
    location: placeName(posting.jobLocation) ?? (remote ? 'Remote' : null),
    url: pageUrl,
    description: htmlToMarkdown(text(posting.description) ?? ''),
    postedAt: calendarDay(posting.datePosted),
  }
}

function fromGreenhouse(data: unknown, pageUrl: string, board: string): JobDraft | null {
  const job = record(data)
  const title = text(job?.title)
  if (!title) return null
  const location = text(record(job?.location)?.name)
  return {
    title,
    company: text(job?.company_name) ?? labelFromSlug(board),
    location,
    url: pageUrl,
    description: htmlToMarkdown(text(job?.content) ?? ''),
    postedAt: calendarDay(job?.first_published),
  }
}

function fromLever(data: unknown, pageUrl: string, company: string): JobDraft | null {
  const job = record(data)
  const title = text(job?.text)
  if (!title) return null
  const categories = record(job?.categories)
  return {
    title,
    company: labelFromSlug(company),
    location: text(categories?.location),
    url: pageUrl,
    description: text(job?.descriptionPlain) ?? htmlToMarkdown(text(job?.description) ?? ''),
    postedAt: calendarDay(job?.createdAt),
  }
}

function fromAshby(data: unknown, pageUrl: string, board: string, id: string): JobDraft | null {
  const jobs = record(data)?.jobs
  if (!Array.isArray(jobs)) return null
  const job = jobs.map(record).find((item) => item?.id === id || text(item?.jobUrl)?.includes(id))
  const title = text(job?.title)
  if (!title) return null
  return {
    title,
    company: labelFromSlug(board),
    location: text(job?.location),
    url: pageUrl,
    description: htmlToMarkdown(text(job?.descriptionHtml) ?? text(job?.descriptionPlain) ?? ''),
    postedAt: calendarDay(job?.publishedDate),
  }
}

function fromRecruitee(data: unknown, pageUrl: string, company: string, slug: string): JobDraft | null {
  const offers = record(data)?.offers
  if (!Array.isArray(offers)) return null
  const offer = offers
    .map(record)
    .find((item) => item?.slug === slug || text(item?.careers_url)?.includes(`/o/${slug}`))
  const title = text(offer?.title)
  if (!title) return null
  return {
    title,
    company: text(offer?.company_name) ?? labelFromSlug(company),
    location: text(offer?.location),
    url: pageUrl,
    description: htmlToMarkdown(text(offer?.description) ?? ''),
    postedAt: calendarDay(offer?.published_at),
  }
}

function fromSmartRecruiters(data: unknown, pageUrl: string): JobDraft | null {
  const job = record(data)
  const title = text(job?.name)
  const company = text(record(job?.company)?.name)
  if (!title || !company) return null
  const location = record(job?.location)
  const place = [text(location?.city), text(location?.country)].filter(Boolean).join(', ')
  const sections = record(record(job?.jobAd)?.sections)
  const description = text(record(sections?.jobDescription)?.text) ?? ''
  return {
    title,
    company,
    location: place || null,
    url: pageUrl,
    description: htmlToMarkdown(description),
    postedAt: calendarDay(job?.releasedDate),
  }
}

function organizationName(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null
  return text(record(value)?.name)
}

function placeName(value: unknown): string | null {
  const places = Array.isArray(value) ? value : [value]
  const names = places.map(onePlace).filter((place): place is string => Boolean(place))
  return names[0] ?? null
}

function onePlace(value: unknown): string | null {
  const address = record(record(value)?.address) ?? record(value)
  const parts = [text(address?.addressLocality), text(address?.addressRegion), text(address?.addressCountry)].filter(
    (part): part is string => Boolean(part),
  )
  return parts.length > 0 ? parts.join(', ') : null
}

function calendarDay(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value).toISOString().slice(0, 10)
  }
  if (typeof value !== 'string') return null
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim())
  return match?.[1] ?? null
}

function labelFromSlug(slug: string): string {
  return decodeURIComponent(slug)
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function text(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed || null
}

