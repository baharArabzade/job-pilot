/** A Job as the main page lists it. postedAt is a calendar day, YYYY-MM-DD. */
export type Job = {
  id: string
  title: string
  company: string
  location: string | null
  url: string
  source: string
  description: string
  postedAt: string | null
}

/** What the Jobs screens know about loading the list. */
export type JobsLoad = { status: 'loading' } | { status: 'error' } | { status: 'ready'; jobs: Job[] }

export type JobDraft = {
  title: string
  company: string
  location: string | null
  url: string
  description: string
  postedAt: string | null
}

export type ReadOutcome =
  | { outcome: 'preview'; draft: JobDraft }
  | { outcome: 'need-paste'; message: string }

export async function fetchJobs(): Promise<Job[]> {
  const response = await fetch('/api/jobs')
  if (!response.ok) {
    throw new Error('Could not load Jobs')
  }
  const body = (await response.json()) as { jobs: Job[] }
  return body.jobs
}

export async function readJobLink(url: string): Promise<ReadOutcome> {
  const response = await fetch('/api/jobs/read', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  if (!response.ok) throw new Error('Could not read that link')
  return (await response.json()) as ReadOutcome
}

export async function deleteJob(id: string): Promise<void> {
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!response.ok) throw new Error('Could not delete that Job')
}

export async function saveManualJob(draft: JobDraft): Promise<Job> {
  const response = await fetch('/api/jobs', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(draft),
  })
  if (!response.ok) throw new Error('Could not add that Job')
  const body = (await response.json()) as { job: Job }
  return body.job
}

export function jobMeta(job: Job): string {
  return [job.company, job.location, job.source, ageLabel(job.postedAt)].filter(Boolean).join(' · ')
}

/** Whole calendar days from the posted day to today, in this machine's local date. */
export function daysSincePosted(postedAt: string | null, now = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(postedAt ?? '')
  if (!match) return null
  const posted = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today - posted) / 86_400_000)
}

function ageLabel(postedAt: string | null): string | null {
  const days = daysSincePosted(postedAt)
  if (days == null) return null
  if (days <= 0) return 'today'
  if (days < 14) return `${days}d ago`
  return `${Math.round(days / 7)}w ago`
}
