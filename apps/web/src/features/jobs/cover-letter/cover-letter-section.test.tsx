import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Profile } from '../../profile/profile.ts'
import { CoverLetterSection } from './cover-letter-section.tsx'
import type { JobChat } from './job-chat.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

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
        { id: 'v2', fileName: 'b.pdf', note: '', savedAt: '2026-12-01' },
      ],
      roleIds: [],
    },
  ],
  targetRoles: [],
}

const emptyChat: JobChat = { jobId: 'job1', cvVersionId: null, messages: [], model: 'fake' }

const withLetter: JobChat = {
  ...emptyChat,
  cvVersionId: 'v2',
  messages: [
    { id: 'm1', author: 'user', kind: 'message', text: 'Write a Cover Letter for this job.', cvVersionId: 'v2', createdAt: '' },
    { id: 'm2', author: 'ai', kind: 'letter', text: 'Dear Northwind team,', cvVersionId: 'v2', createdAt: '' },
  ],
}

type Reply = { ok: boolean; body: unknown }

/** Answers each request by its URL and method. */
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

function renderSection() {
  render(
    <MemoryRouter>
      <CoverLetterSection jobId="job1" />
    </MemoryRouter>,
  )
}

test('without a Profile, it points to the Profile page and offers no letter', async () => {
  stubApi({
    'GET /api/profile': { ok: true, body: { ...profile, exists: false, cvs: [] } },
    'GET /api/jobs/job1/chat': { ok: true, body: emptyChat },
  })
  renderSection()

  expect(await screen.findByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
  expect(screen.queryByRole('button', { name: 'Write a Cover Letter' })).not.toBeInTheDocument()
})

test('starts on the current version of the first CV and says when the fake model is answering', async () => {
  stubApi({
    'GET /api/profile': { ok: true, body: profile },
    'GET /api/jobs/job1/chat': { ok: true, body: emptyChat },
  })
  renderSection()

  expect(await screen.findByLabelText('CV for this Job')).toHaveValue('v2')
  expect(screen.getByText(/Practice mode/)).toBeInTheDocument()
})

test('"Write a Cover Letter" sends the chosen CV and shows the request and the letter', async () => {
  const fetchMock = stubApi({
    'GET /api/profile': { ok: true, body: profile },
    'GET /api/jobs/job1/chat': { ok: true, body: emptyChat },
    'POST /api/jobs/job1/chat/cover-letter': { ok: true, body: withLetter },
  })
  renderSection()

  fireEvent.click(await screen.findByRole('button', { name: 'Write a Cover Letter' }))

  expect(await screen.findByRole('article', { name: 'Letter 1 · from Frontend CV · v2 (current)' })).toHaveTextContent(
    'Dear Northwind team,',
  )
  expect(screen.getByText('Write a Cover Letter for this job.')).toBeInTheDocument()
  const write = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/cover-letter'))!
  expect((write[1] as RequestInit).body).toBe('{"cvVersionId":"v2"}')
})

test('a failed letter shows the message and Try again, and a second try can work', async () => {
  stubApi({
    'GET /api/profile': { ok: true, body: profile },
    'GET /api/jobs/job1/chat': { ok: true, body: emptyChat },
    'POST /api/jobs/job1/chat/cover-letter': [
      { ok: false, body: { error: 'The AI could not answer right now. Try again in a moment.' } },
      { ok: true, body: withLetter },
    ],
  })
  renderSection()

  fireEvent.click(await screen.findByRole('button', { name: 'Write a Cover Letter' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('The AI could not answer right now.')

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  expect(screen.getByRole('article')).toHaveTextContent('Dear Northwind team,')
})

test('picking another CV saves it for this Job', async () => {
  const fetchMock = stubApi({
    'GET /api/profile': { ok: true, body: profile },
    'GET /api/jobs/job1/chat': { ok: true, body: emptyChat },
    'PUT /api/jobs/job1/chat/cv': { ok: true, body: { ...emptyChat, cvVersionId: 'v1' } },
  })
  renderSection()

  fireEvent.change(await screen.findByLabelText('CV for this Job'), { target: { value: 'v1' } })

  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/jobs/job1/chat/cv', expect.objectContaining({ method: 'PUT' })))
  expect(screen.getByLabelText('CV for this Job')).toHaveValue('v1')
})
