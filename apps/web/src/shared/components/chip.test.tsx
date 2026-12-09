import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Chip, ToggleChip } from './chip.tsx'

afterEach(cleanup)

test('a plain chip is only text, not a button', () => {
  render(<Chip tone="accent">default</Chip>)
  expect(screen.getByText('default')).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('a removable chip has a remove button that says what it removes', () => {
  const onRemove = vi.fn()
  render(
    <Chip onRemove={onRemove} removeLabel="Remove the filter Language is English">
      Language is English
    </Chip>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Remove the filter Language is English' }))
  expect(onRemove).toHaveBeenCalledOnce()
})

test('a toggle chip reports pressed or not pressed, and asks for the opposite when clicked', () => {
  const onChange = vi.fn()
  const { rerender } = render(
    <ToggleChip pressed={false} onChange={onChange}>
      Remote
    </ToggleChip>,
  )
  const chip = screen.getByRole('button', { name: 'Remote' })
  expect(chip).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(chip)
  expect(onChange).toHaveBeenLastCalledWith(true)

  rerender(
    <ToggleChip pressed onChange={onChange}>
      Remote
    </ToggleChip>,
  )
  expect(screen.getByRole('button', { name: 'Remote' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Remote' }))
  expect(onChange).toHaveBeenLastCalledWith(false)
})
