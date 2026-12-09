import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test } from 'vitest'
import { NavItem } from './nav-item.tsx'

afterEach(cleanup)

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
