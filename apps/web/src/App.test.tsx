import { fireEvent, render, screen } from '@testing-library/react'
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

afterEach(() => {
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

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tracker' })).toBeInTheDocument()
  expect(screen.getByText('Northwind Labs · Amsterdam, Netherlands · Sample · 12d ago')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Junior Machine Learning Engineer' })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))

  expect(screen.getByRole('heading', { name: 'Junior Machine Learning Engineer' })).toBeInTheDocument()
  expect(screen.getByText('Dune Research · Sample · 2d ago')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /Frontend Engineer/ }))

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

test('shows an error when Jobs cannot be loaded', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

  render(<App />)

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

  render(<App />)

  expect(await screen.findByText('No Jobs yet.')).toBeInTheDocument()
})
