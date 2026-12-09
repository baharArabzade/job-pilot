import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { MenuItem } from './menu-item.tsx'

afterEach(cleanup)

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
