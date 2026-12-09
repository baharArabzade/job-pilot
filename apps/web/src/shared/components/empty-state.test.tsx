import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { EmptyState } from './empty-state.tsx'

afterEach(cleanup)

test('shows the title, the help text and the action', () => {
  render(<EmptyState title="Nothing here" description="Add one." action={<button type="button">Add</button>} />)
  expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument()
  expect(screen.getByText('Add one.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
})

test('needs only a title, and the picture is hidden from screen readers', () => {
  const { container } = render(<EmptyState compact title="Nothing here" />)
  expect(container.querySelector('.emptystate.compact')).not.toBeNull()
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(container.querySelector('p')).toBeNull()
})
