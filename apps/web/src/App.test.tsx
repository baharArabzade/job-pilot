import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'

const jobs = [
  {
    id: 'sample-dune-junior-ml',
    title: 'Junior Machine Learning Engineer',
    company: 'Dune Research',
    location: null,
    url: 'https://example.com/jobs/sample-dune-junior-ml',
    source: 'Sample',
    description: 'A first ML role.',
    postedAt: isoDaysAgo(2),
  },
  {
    id: 'sample-northwind-frontend',
    title: 'Frontend Engineer',
    company: 'Northwind Labs',
    location: 'Amsterdam, Netherlands',
    url: 'https://example.com/jobs/sample-northwind-frontend',
    source: 'Sample',
    description: 'Build the web app customers open every day.',
    postedAt: isoDaysAgo(12),
  },
]

function isoDaysAgo(daysAgo: number): string {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('shows Jobs in the prototype layout', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobs }),
    }),
  )

  renderAt('/jobs')

  expect(await screen.findByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tracker' })).toBeInTheDocument()
  expect(screen.getByText('Northwind Labs · Amsterdam, Netherlands · Sample · 12d ago')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Junior Machine Learning Engineer' })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

  expect(screen.getByRole('heading', { name: 'Junior Machine Learning Engineer' })).toBeInTheDocument()
  expect(screen.getByText('Dune Research · Sample · 2d ago')).toBeInTheDocument()

  const row = screen.getByRole('link', { name: /Northwind Labs · Amsterdam, Netherlands · Sample · 12d ago/ })
  expect(row).toHaveAttribute('href', '/jobs/sample-northwind-frontend')
  fireEvent.click(row)
  expect(screen.getByRole('button', { name: 'Delete Frontend Engineer at Northwind Labs' })).toBeInTheDocument()

  expect(screen.getByRole('button', { name: '← Jobs' })).toBeInTheDocument()
  expect(screen.getByText('Build the web app customers open every day.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'View Frontend Engineer at Northwind Labs' })).toHaveAttribute(
    'href',
    'https://example.com/jobs/sample-northwind-frontend',
  )

  fireEvent.click(screen.getByRole('button', { name: '← Jobs' }))
  expect(screen.getByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith('/api/jobs')
})

test('adds a Manual Job from pasted text when the link is LinkedIn', async () => {
  const saved = {
    id: 'manual:linkedin',
    title: 'Frontend Engineer',
    company: 'Pasted Co',
    location: null,
    url: 'https://www.linkedin.com/jobs/view/99',
    source: 'Manual',
    description: 'Build the screens customers book with.',
    postedAt: null,
  }
  let added = false
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/jobs/read') {
        return {
          ok: true,
          json: async () => ({
            outcome: 'need-paste',
            message: 'LinkedIn and Indeed links are not read from here. Paste the posting text instead.',
          }),
        }
      }
      if (url === '/api/jobs' && init?.method === 'POST') {
        added = true
        return { ok: true, json: async () => ({ job: saved }) }
      }
      return { ok: true, json: async () => jobPageReply(url) ?? { jobs: added ? [...jobs, saved] : jobs } }
    }),
  )

  renderAt('/jobs')
  fireEvent.click(await screen.findByRole('button', { name: 'Manual Job' }))
  expect(screen.getByRole('heading', { name: 'Add a Manual Job' })).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Link to the posting'), {
    target: { value: 'https://www.linkedin.com/jobs/view/99' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Read link' }))

  expect(await screen.findByText(/LinkedIn and Indeed links are not read/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Frontend Engineer' } })
  fireEvent.change(screen.getByLabelText('Company'), { target: { value: 'Pasted Co' } })
  fireEvent.change(screen.getByLabelText('Posting text'), { target: { value: 'Build the screens customers book with.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add the Job' }))

  expect(await screen.findByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(screen.getByText('Build the screens customers book with.')).toBeInTheDocument()
  expect(screen.getByText('Pasted Co · Manual')).toBeInTheDocument()
})

test('deletes a Job and returns to the list', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        return { ok: true, status: 204, json: async () => ({}) }
      }
      return { ok: true, json: async () => ({ jobs }) }
    }),
  )

  renderAt('/jobs')
  fireEvent.click(await screen.findByRole('button', { name: 'Clear' }))
  fireEvent.click(screen.getByRole('button', { name: 'Delete Junior Machine Learning Engineer at Dune Research' }))

  expect(await screen.findByRole('button', { name: 'Manual Job' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Junior Machine Learning Engineer' })).not.toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith(
    `/api/jobs/${encodeURIComponent('sample-dune-junior-ml')}`,
    expect.objectContaining({ method: 'DELETE' }),
  )
})

test('shows an error when Jobs cannot be loaded', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

  renderAt('/jobs')

  expect(await screen.findByRole('alert')).toHaveTextContent('Jobs could not be loaded')
})

test('shows an empty state when there are no Jobs', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobs: [] }),
    }),
  )

  renderAt('/jobs')

  expect(await screen.findByText('No Jobs yet.')).toBeInTheDocument()
})

test('each screen has its own address: /profile opens the Profile, and the nav links point at real paths', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () => (url === '/api/profile' ? { exists: false, notOnMyCv: '', cvs: [], targetRoles: [] } : { jobs }),
    })),
  )

  renderAt('/profile')

  expect(await screen.findByText(/No Target Roles yet/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
  expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('href', '/jobs')
  expect(screen.getByRole('link', { name: 'Jobs' })).not.toHaveAttribute('aria-current')
})

/** What a Job page loads besides the Jobs: no Profile yet and an empty Job Chat. */
function jobPageReply(url: string): unknown {
  if (url === '/api/profile') return { exists: false, notOnMyCv: '', cvs: [], targetRoles: [] }
  if (url.endsWith('/chat')) {
    return { jobId: '', cvVersionId: null, cvConfirmed: false, chosenLetterId: null, messages: [], application: null, model: 'fake' }
  }
  return null
}

test('a Job opens at its own address, and a Job that does not exist says so', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({ ok: true, json: async () => jobPageReply(url) ?? { jobs } })),
  )

  renderAt('/jobs/sample-northwind-frontend')
  expect(await screen.findByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(screen.getByText('Build the web app customers open every day.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page')
  cleanup()

  renderAt('/jobs/nope')
  expect(await screen.findByRole('alert')).toHaveTextContent('That Job was not found.')
  expect(screen.getByRole('link', { name: 'Back to Jobs' })).toHaveAttribute('href', '/jobs')
})

test('an unknown address goes to the Jobs list', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ jobs }) }))

  renderAt('/nowhere')

  expect(await screen.findByRole('button', { name: 'Manual Job' })).toBeInTheDocument()
})
