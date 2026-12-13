// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// A fake model for the Job Chat. No real LLM is called; replies are built from templates
// so the page can be judged. State lives in memory and is gone on reload.

import type { Job } from '../jobs.ts'
import type { Profile } from '../../profile/profile.ts'

export type CvOption = {
  versionId: string
  label: string
  short: string
  cvName: string
  fileName: string
  note: string
  savedAt: string
  /** Set for a PDF uploaded in this prototype: a blob URL, never saved to the real Profile. */
  url?: string
}

export type ChatMessage =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'answer'; text: string }
  | {
      id: string
      role: 'letter'
      /** 'pasted': a letter the user wrote elsewhere and pasted in. */
      source: 'ai' | 'pasted'
      intro: string
      body: string
      cvLabel: string
      number: number
    }
  | { id: string; role: 'cv-switch'; cvLabel: string }

export type ChatState = {
  cvVersionId: string | null
  messages: ChatMessage[]
  /** The letter card last chosen with "Use as Cover Letter". */
  chosenLetterId: string | null
  /** Step 1 done: the user said "Use this CV" for this Job. Picking another CV undoes it. */
  cvConfirmed: boolean
  thinking: boolean
}

export type LetterMessage = Extract<ChatMessage, { role: 'letter' }>

/** What marking the Job Applied froze: a copy of the Cover Letter and the CV Version as they stood. */
export type AppliedRecord = { on: string; letter: LetterMessage | null; cv: CvOption | null }

export const WRITE_REQUEST = 'Write a Cover Letter for this Job.'

export function emptyChat(cvVersionId: string | null): ChatState {
  return { cvVersionId, messages: [], chosenLetterId: null, cvConfirmed: false, thinking: false }
}

/** Every version of every CV, newest version first inside each CV. */
export function cvOptions(profile: Profile): CvOption[] {
  return profile.cvs.flatMap((cv) =>
    cv.versions
      .map((version, index) => ({
        versionId: version.id,
        cvName: cv.name,
        short: `${cv.name} · v${index + 1}`,
        fileName: version.fileName,
        note: version.note,
        savedAt: version.savedAt,
        label: `${cv.name} · v${index + 1}${version.id === cv.currentVersionId ? ' (current)' : ''}${version.note ? ` · ${version.note}` : ''}`,
      }))
      .reverse(),
  )
}

/** The current version of the first CV. (The real rule picks the CV of the Job's Target Role; Jobs have no role yet.) */
export function startingCv(profile: Profile): string | null {
  const cv = profile.cvs[0]
  return cv ? cv.currentVersionId : null
}

let counter = 0
export const nextId = () => `m${++counter}`

type Tone = 'default' | 'casual' | 'short' | 'formal'

function toneOf(text: string): Tone {
  const t = text.toLowerCase()
  if (/casual|relaxed|friendl|warm|human/.test(t)) return 'casual'
  if (/short|concise|brief|cut/.test(t)) return 'short'
  if (/formal|professional/.test(t)) return 'formal'
  return 'default'
}

const asksForLetter = (text: string) =>
  /letter|rewrite|write|casual|short|formal|mention|tone|longer|again|change|make it|add|remove/i.test(text)

function firstBullets(job: Job, count: number): string[] {
  return job.description
    .split('\n')
    .filter((line) => line.startsWith('- '))
    .slice(0, count)
    .map((line) => line.slice(2).replace(/\*\*/g, '').replace(/\.$/, ''))
}

function letterBody(job: Job, tone: Tone, extra: string | null): string {
  const asks = firstBullets(job, 2)
  const want = asks.length ? asks.map((a) => a.charAt(0).toLowerCase() + a.slice(1)).join(' and ') : 'the work this team does'
  const greeting = tone === 'casual' ? `Hi ${job.company} team,` : `Dear hiring team at ${job.company},`
  const close = tone === 'casual' ? 'Cheers,\nBahar' : 'Kind regards,\nBahar Arabzade'

  if (tone === 'short') {
    return [
      greeting,
      `I'd like to apply for the ${job.title} role. I've spent five years building React and TypeScript products, from a high-traffic SaaS platform to a geospatial climate-tech app where I was the only frontend developer.`,
      `Your posting asks for ${want}. That is the work I enjoy most, and I'd be glad to talk about how I could help.`,
      extra ?? '',
      close,
    ]
      .filter(Boolean)
      .join('\n\n')
  }

  const opening =
    tone === 'casual'
      ? `I saw the ${job.title} opening and honestly, it reads like a description of the work I like doing most.`
      : tone === 'formal'
        ? `I am writing to apply for the position of ${job.title} at ${job.company}.`
        : `I'm applying for the ${job.title} role at ${job.company}.`

  return [
    greeting,
    opening,
    `Over the last five years I have built and maintained frontend applications in React, Next.js and TypeScript. At Porsline I worked on a high-traffic B2B SaaS product, including its move to Next.js and its performance work. At BitaGreen I was the only frontend developer on a geospatial climate-tech platform, and took features from first requirements to production.`,
    `Your posting asks for ${want}. I like working across the frontend and backend boundary, and recently built an end-to-end ML application with a Python backend and a data pipeline, so I'm comfortable outside the browser too.`,
    extra ?? '',
    tone === 'casual'
      ? `I'd love to chat about the role whenever suits you.`
      : `I would welcome the chance to discuss how I can contribute to ${job.company}.`,
    close,
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** What the fake AI says back to `text`, given the conversation so far. */
export function fakeReply(job: Job, cvLabel: string, messages: ChatMessage[], text: string): ChatMessage {
  const letters = messages.filter((m) => m.role === 'letter')
  const isQuestion = text.trim().endsWith('?') && !/can you|could you|make|write/i.test(text)

  if (isQuestion || !asksForLetter(text)) {
    const asks = firstBullets(job, 3)
    return {
      id: nextId(),
      role: 'answer',
      text:
        `(Fake answer.) Reading the posting, ${job.company} seems to care most about: ` +
        (asks.length ? asks.join('; ') : 'the skills in the description') +
        `. Your ${cvLabel} covers most of this. A real answer would come from the model.`,
    }
  }

  const mention = /mention (.+)/i.exec(text)
  const extra = mention ? `I also want to mention ${mention[1].replace(/[.?!]$/, '')}.` : null
  const tone = toneOf(text)
  const intro =
    letters.length === 0
      ? `Here's a first draft based on the posting and your ${cvLabel}.`
      : tone === 'default'
        ? `Here's a new version.`
        : `Here's a ${tone === 'short' ? 'shorter' : `more ${tone}`} version.`

  return {
    id: nextId(),
    role: 'letter',
    source: 'ai',
    intro,
    body: letterBody(job, tone, extra),
    cvLabel,
    number: letters.length + 1,
  }
}

/** A letter the user wrote themselves. It joins the Job Chat like any letter, already chosen. */
export function pastedLetter(text: string, cvLabel: string, messages: ChatMessage[]): LetterMessage {
  return {
    id: nextId(),
    role: 'letter',
    source: 'pasted',
    intro: 'You pasted your own letter.',
    body: text.trim(),
    cvLabel,
    number: messages.filter((m) => m.role === 'letter').length + 1,
  }
}

let uploads = 0
/** A PDF uploaded on the CV tab. PROTOTYPE: kept in memory only, never sent to the API. */
export function uploadedOption(file: File, cvName: string, versionNumber: number, note: string): CvOption {
  uploads += 1
  return {
    versionId: `upload-${uploads}`,
    cvName,
    short: `${cvName} · v${versionNumber}`,
    label: `${cvName} · v${versionNumber}${note ? ` · ${note}` : ''}`,
    fileName: file.name,
    note,
    savedAt: new Date().toISOString().slice(0, 10),
    url: URL.createObjectURL(file),
  }
}

/** Where a CV option's PDF is shown from. */
export function optionPdf(option: CvOption, real: (id: string) => string): { url: string; name: string } {
  return { url: option.url ?? real(option.versionId), name: option.fileName }
}
