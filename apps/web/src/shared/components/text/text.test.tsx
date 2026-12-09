import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { Text } from './text.tsx'

afterEach(cleanup)

test('the element is chosen for meaning and the variant for looks', () => {
  render(
    <>
      <Text as="h2" variant="title">
        A title
      </Text>
      <Text as="p" variant="caption" tone="muted">
        A hint
      </Text>
    </>,
  )
  expect(screen.getByRole('heading', { level: 2, name: 'A title' })).toHaveClass('ds-text--title')
  expect(screen.getByText('A hint').tagName).toBe('P')
  expect(screen.getByText('A hint')).toHaveClass('ds-text--caption', 'ds-text--muted')
})

test('is body text by default, with no tone class, and can be cut to one line', () => {
  render(<Text truncate>Long name</Text>)
  const text = screen.getByText('Long name')
  expect(text).toHaveClass('ds-text--body', 'ds-text--truncate')
  expect(text.className).not.toMatch(/ds-text--(muted|quiet|danger)/)
})
