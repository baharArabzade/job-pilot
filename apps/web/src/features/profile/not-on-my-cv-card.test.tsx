import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { NotOnMyCvCard } from './not-on-my-cv-card.tsx'
import { MAX_NOT_ON_MY_CV_CHARS, type Profile } from './profile.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const profileWith = (notOnMyCv: string): Profile => ({ exists: false, notOnMyCv, cvs: [], targetRoles: [] })

function stubSave(response: { ok: boolean; body: unknown }) {
  const fetchMock = vi.fn(async () => ({ ok: response.ok, json: async () => response.body }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

test('shows the saved text, and Save is off until something changes', () => {
  render(<NotOnMyCvCard text="Open-source maintainer." onSaved={() => {}} />)
  expect(screen.getByLabelText('Not on my CV text')).toHaveValue('Open-source maintainer.')
  expect(screen.getByRole('button', { name: 'Save text' })).toBeDisabled()
  expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()
})

test('editing says there are unsaved changes, and saving sends the text and hands up the new Profile', async () => {
  const fetchMock = stubSave({ ok: true, body: profileWith('New text') })
  const onSaved = vi.fn()
  render(<NotOnMyCvCard text="" onSaved={onSaved} />)

  fireEvent.change(screen.getByLabelText('Not on my CV text'), { target: { value: 'New text' } })
  expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Save text' }))

  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(profileWith('New text')))
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe('/api/profile/not-on-my-cv')
  expect(init.method).toBe('PUT')
  expect(init.body).toBe('{"text":"New text"}')
  expect(await screen.findByText('Saved')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save text' })).toBeDisabled()
})

test('shows the API message when saving fails, and keeps what was typed', async () => {
  stubSave({ ok: false, body: { error: 'The text could not be saved right now.' } })
  render(<NotOnMyCvCard text="" onSaved={() => {}} />)

  fireEvent.change(screen.getByLabelText('Not on my CV text'), { target: { value: 'Keep me' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save text' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('The text could not be saved right now.')
  expect(screen.getByLabelText('Not on my CV text')).toHaveValue('Keep me')
})

test('counts the characters, and refuses to save over the limit before asking the API', () => {
  const fetchMock = stubSave({ ok: true, body: profileWith('') })
  render(<NotOnMyCvCard text="" onSaved={() => {}} />)

  fireEvent.change(screen.getByLabelText('Not on my CV text'), { target: { value: 'x'.repeat(MAX_NOT_ON_MY_CV_CHARS + 1) } })
  expect(screen.getByText(`${(MAX_NOT_ON_MY_CV_CHARS + 1).toLocaleString('en')} / ${MAX_NOT_ON_MY_CV_CHARS.toLocaleString('en')}`)).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('too long')
  expect(screen.getByRole('button', { name: 'Save text' })).toBeDisabled()
  expect(fetchMock).not.toHaveBeenCalled()
})
