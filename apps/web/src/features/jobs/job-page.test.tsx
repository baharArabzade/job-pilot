import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Profile } from '../profile/profile.ts'
import { JobPage } from './job-page.tsx'
import type { JobChat } from './job-page/job-chat.ts'
import type { Job } from './jobs.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const job: Job = {
  id: 'job1',
  title: 'Frontend Engineer',
  company: 'Northwind',
  location: 'Amsterdam',
  url: 'https://jobs.example/northwind',
  source: 'manual',
  description: 'Build the web app in React.',
  postedAt: null,
}

const profile: Profile = {
  exists: true,
  notOnMyCv: '',
  cvs: [
    {
      id: 'cv1',
      name: 'Frontend CV',
      currentVersionId: 'v2',
      versions: [
        { id: 'v1', fileName: 'a.pdf', note: '', savedAt: '2026-11-01' },
        { id: 'v2', fileName: 'b.pdf', note: 'Shorter', savedAt: '2026-12-01' },
      ],
      roleIds: [],
    },
  ],
  targetRoles: [],
}

const emptyChat: JobChat = {
  jobId: 'job1',
  cvVersionId: null,
  cvConfirmed: false,
  chosenLetterId: null,
  messages: [],
  application: null,
  model: 'fake',
}

const msg = (id: string, author: 'user' | 'ai', kind: JobChat['messages'][number]['kind'], text: string) => ({
  id,
  author,
  kind,
  text,
  cvVersionId: 'v2',
  createdAt: '',
})

const withLetter: JobChat = {
  ...emptyChat,
  cvVersionId: 'v2',
  messages: [msg('m1', 'user', 'message', 'Write a Cover Letter for this job.'), msg('m2', 'ai', 'letter', 'Dear Northwind team,')],
}

type Reply = { ok: boolean; body: unknown }
const ok = (body: unknown): Reply => ({ ok: true, body })

/** Answers each request by its method and URL; a list answers in turn. */
function stubApi(routes: Record<string, Reply | Reply[]>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`
    const entry = routes[key]
    if (!entry) throw new Error(`Unexpected request ${key}`)
    const reply = Array.isArray(entry) ? (entry.shift() as Reply) : entry
    return { ok: reply.ok, json: async () => reply.body }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const CHAT = '/api/jobs/job1/chat'

function renderPage() {
  render(
    <MemoryRouter>
      <JobPage job={job} busy={false} error={null} onBack={() => {}} onDelete={() => {}} />
    </MemoryRouter>,
  )
}

const tab = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const bodyOf = (fetchMock: ReturnType<typeof stubApi>, key: string) => {
  const call = fetchMock.mock.calls.find(([url, init]) => `${init?.method ?? 'GET'} ${url}` === key)
  return JSON.parse(String(call?.[1]?.body)) as unknown
}

test('a new Job shows the ad, "Not applied" and step 1 of 3 open, on the starting CV', async () => {
  stubApi({ 'GET /api/profile': ok(profile), [`GET ${CHAT}`]: ok(emptyChat) })
  renderPage()

  expect(await screen.findByText('0 of 3 done')).toBeInTheDocument()
  expect(screen.getByText('Not applied')).toBeInTheDocument()
  expect(screen.getByText('Build the web app in React.')).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'CV for this Job' })).toHaveValue('v2')
})

test('"Use this CV" saves the CV for the Job and moves on to step 2', async () => {
  const fetchMock = stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok(emptyChat),
    [`PUT ${CHAT}/cv`]: ok({ ...emptyChat, cvVersionId: 'v2', cvConfirmed: true }),
  })
  renderPage()

  fireEvent.click(await screen.findByRole('button', { name: 'Use this CV' }))

  expect(await screen.findByText('1 of 3 done')).toBeInTheDocument()
  expect(bodyOf(fetchMock, `PUT ${CHAT}/cv`)).toEqual({ cvVersionId: 'v2', confirm: true })
  expect(screen.getByRole('button', { name: 'CV · chosen' })).toBeInTheDocument()
})

test('"Write a Cover Letter" opens the Cover Letter tab and shows the saved letter with "Use as Cover Letter"', async () => {
  const fetchMock = stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok(emptyChat),
    [`POST ${CHAT}/messages`]: ok(withLetter),
    [`PUT ${CHAT}/cover-letter`]: ok({ ...withLetter, chosenLetterId: 'm2' }),
  })
  renderPage()

  const step2 = (await screen.findByText('Write your Cover Letter')).closest('li')!
  fireEvent.click(within(step2).getByRole('button', { name: 'Open' }))
  fireEvent.click(within(step2).getByRole('button', { name: 'Write a Cover Letter' }))

  expect(await screen.findByText(/Here's a first draft based on the posting and your Frontend CV · v2/)).toBeInTheDocument()
  expect(bodyOf(fetchMock, `POST ${CHAT}/messages`)).toEqual({ text: 'Write a Cover Letter for this job.', cvVersionId: 'v2' })
  expect(screen.getByRole('region', { name: 'Cover Letter for this Job' })).toHaveTextContent('No Cover Letter yet')

  fireEvent.click(screen.getByRole('button', { name: 'Use as Cover Letter' }))

  const status = screen.getByRole('region', { name: 'Cover Letter for this Job' })
  await waitFor(() => expect(within(status).getByRole('heading')).toHaveTextContent('Letter 1 · written with AI (chosen)'))
  expect(screen.getByRole('button', { name: 'Cover Letter · chosen' })).toBeInTheDocument()
})

test('a question gets an answer bubble, not a letter card', async () => {
  stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok(withLetter),
    [`POST ${CHAT}/messages`]: ok({
      ...withLetter,
      messages: [...withLetter.messages, msg('m3', 'user', 'message', 'Any tips?'), msg('m4', 'ai', 'answer', 'Mention React.')],
    }),
  })
  renderPage()
  tab(/^Cover Letter/)

  fireEvent.change(await screen.findByRole('textbox', { name: 'Message' }), { target: { value: 'Any tips?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))

  expect(await screen.findByText('Mention React.')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Use as Cover Letter' })).toHaveLength(1)
})

test('when the AI fails, the message stays with the reason and "Try again" sends it again', async () => {
  const fetchMock = stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok(withLetter),
    [`POST ${CHAT}/messages`]: [
      { ok: false, body: { error: 'The AI could not answer right now. Try again in a moment.' } },
      ok({ ...withLetter, messages: [...withLetter.messages, msg('m3', 'user', 'message', 'Shorter'), msg('m4', 'ai', 'letter', 'Hi.')] }),
    ],
  })
  renderPage()
  tab(/^Cover Letter/)

  fireEvent.change(await screen.findByRole('textbox', { name: 'Message' }), { target: { value: 'Shorter' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('No answer from the AIThe AI could not answer right now. Try again in a moment.')
  expect(screen.getByText('Shorter')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Letter 2 · from Frontend CV · v2')).toBeInTheDocument()
  expect(fetchMock.mock.calls.filter(([url]) => url === `${CHAT}/messages`)).toHaveLength(2)
})

test('a pasted letter becomes the Cover Letter', async () => {
  const fetchMock = stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok({ ...emptyChat, cvVersionId: 'v2', cvConfirmed: true }),
    [`POST ${CHAT}/pasted-letter`]: ok({
      ...emptyChat,
      cvVersionId: 'v2',
      cvConfirmed: true,
      chosenLetterId: 'p1',
      messages: [{ ...msg('p1', 'user', 'letter', 'My own letter.') }],
    }),
  })
  renderPage()

  fireEvent.click(await screen.findByRole('button', { name: 'Paste your own' }))
  fireEvent.change(screen.getByRole('textbox', { name: /Your Cover Letter/ }), { target: { value: 'My own letter.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Use this letter' }))

  expect(await screen.findByText('2 of 3 done')).toBeInTheDocument()
  expect(screen.getByText('Letter 1 chosen · pasted by you')).toBeInTheDocument()
  expect(bodyOf(fetchMock, `POST ${CHAT}/pasted-letter`)).toEqual({ text: 'My own letter.' })
})

test('Mark as Applied shows the chip and what was sent, kept apart from the chat', async () => {
  const chosen = { ...withLetter, cvConfirmed: true, chosenLetterId: 'm2' }
  stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok(chosen),
    'POST /api/jobs/job1/application': ok({
      ...chosen,
      application: { appliedOn: '2026-12-13', coverLetter: 'Dear Northwind team,', cvVersionId: 'v2' },
    }),
  })
  renderPage()

  fireEvent.click(await screen.findByRole('button', { name: 'Mark as Applied' }))

  expect(await screen.findByText('Applied · 13 Dec 2026')).toBeInTheDocument()
  expect(screen.getByText('What you sent')).toBeInTheDocument()
  expect(screen.getByText('Frontend CV · v2 · Shorter')).toBeInTheDocument()
})

test('the CV tab lists every version and uploads a tweaked one as a new version, then uses it', async () => {
  const withV3: Profile = {
    ...profile,
    cvs: [
      {
        ...profile.cvs[0]!,
        currentVersionId: 'v3',
        versions: [...profile.cvs[0]!.versions, { id: 'v3', fileName: 'c.pdf', note: 'Tweaked for Northwind', savedAt: '2026-12-13' }],
      },
    ],
  }
  const fetchMock = stubApi({
    'GET /api/profile': ok(profile),
    [`GET ${CHAT}`]: ok(emptyChat),
    'POST /api/cvs/cv1/versions': ok(withV3),
    [`PUT ${CHAT}/cv`]: ok({ ...emptyChat, cvVersionId: 'v3', cvConfirmed: true }),
  })
  renderPage()
  tab(/^CV/)

  const list = await screen.findByRole('region', { name: 'Your CVs' }).catch(() => screen.findByText('Your CVs'))
  expect(list).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Upload a CV' }))
  const pdf = new File(['%PDF-1.4'], 'c.pdf', { type: 'application/pdf' })
  fireEvent.change(screen.getByLabelText('CV PDF file'), { target: { files: [pdf] } })
  expect(screen.getByRole('textbox', { name: /What changed/ })).toHaveValue('Tweaked for Northwind')
  fireEvent.click(screen.getByRole('button', { name: 'Upload and use for this Job' }))

  const chosen = await screen.findByRole('region', { name: 'CV for this Job' })
  await waitFor(() => expect(within(chosen).getByRole('heading')).toHaveTextContent('Frontend CV · v3 (chosen)'))
  expect(bodyOf(fetchMock, `PUT ${CHAT}/cv`)).toEqual({ cvVersionId: 'v3', confirm: true })
})

test('without a Profile, the Job Chat is off and points to the Profile', async () => {
  stubApi({ 'GET /api/profile': ok({ ...profile, exists: false, cvs: [] }), [`GET ${CHAT}`]: ok(emptyChat) })
  renderPage()

  expect(await screen.findByText('Job Chat is off')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
})
