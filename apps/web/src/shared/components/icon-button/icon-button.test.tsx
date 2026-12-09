import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { IconButton } from './icon-button.tsx'

afterEach(cleanup)

test('an icon button always has a name and a tooltip from its label', () => {
  const onClick = vi.fn()
  render(<IconButton icon={<svg aria-hidden="true" />} label="Delete the Target Role ML" tone="danger" onClick={onClick} />)
  const button = screen.getByRole('button', { name: 'Delete the Target Role ML' })
  expect(button).toHaveAttribute('title', 'Delete the Target Role ML')
  expect(button).toHaveClass('ds-iconbutton--danger')
  fireEvent.click(button)
  expect(onClick).toHaveBeenCalledOnce()
})
