import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { ListRow } from './list-row.tsx'
import { MenuItem } from './menu-item.tsx'
import { NavItem } from './nav-item.tsx'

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

test('a menu item marks the current choice', () => {
  render(
    <>
      <MenuItem selected>Posted date</MenuItem>
      <MenuItem>Company</MenuItem>
    </>,
  )
  expect(screen.getByRole('button', { name: 'Posted date' })).toHaveAttribute('aria-current', 'true')
  expect(screen.getByRole('button', { name: 'Company' })).not.toHaveAttribute('aria-current')
})

test('a nav item without `to` is shown but disabled', () => {
  render(
    <MemoryRouter initialEntries={['/jobs']}>
      <NavItem to="/jobs">Jobs</NavItem>
      <NavItem>Tracker</NavItem>
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Tracker' })).toHaveAttribute('aria-disabled', 'true')
})
