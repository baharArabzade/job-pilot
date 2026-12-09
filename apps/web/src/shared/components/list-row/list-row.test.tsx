import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ListRow } from './list-row.tsx'

afterEach(cleanup)

test('a row with `to` is a link, with the title and detail inside it', () => {
  render(
    <MemoryRouter>
      <ListRow title="Frontend Engineer" meta="Harbour · 6d ago" to="/jobs/1" />
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: /Frontend Engineer/ })).toHaveAttribute('href', '/jobs/1')
})

test('a row with `onOpen` is a button, and its actions are separate buttons', () => {
  const onOpen = vi.fn()
  render(
    <MemoryRouter>
      <ListRow title="ML Engineer" meta="1 CV" quietMeta onOpen={onOpen} actions={<button type="button">Preview</button>} />
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: /ML Engineer/ }))
  expect(onOpen).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Preview' })).toBeInTheDocument()
})

test('a row with neither is plain text', () => {
  render(
    <MemoryRouter>
      <ListRow title="Frontend CV" meta="No role yet" />
    </MemoryRouter>,
  )
  expect(screen.getByRole('heading', { name: 'Frontend CV' })).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

test('a selected row is marked on its button', () => {
  render(
    <MemoryRouter>
      <ListRow title="ML CV" selected onOpen={() => {}} />
      <ListRow title="Frontend CV" onOpen={() => {}} />
    </MemoryRouter>,
  )
  expect(screen.getByRole('button', { name: 'ML CV' })).toHaveAttribute('aria-current', 'true')
  expect(screen.getByRole('button', { name: 'Frontend CV' })).not.toHaveAttribute('aria-current')
})
