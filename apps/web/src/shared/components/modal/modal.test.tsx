import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Modal } from './modal.tsx'

afterEach(cleanup)

test('renders its children in a dialog named by the title', () => {
  render(
    <Modal title="Add a CV" onClose={() => {}}>
      <p>Form goes here</p>
    </Modal>,
  )
  const dialog = screen.getByRole('dialog', { name: 'Add a CV' })
  expect(dialog).toHaveAttribute('aria-modal', 'true')
  expect(dialog).toContainElement(screen.getByText('Form goes here'))
  expect(screen.getByRole('heading', { name: 'Add a CV' })).toBeInTheDocument()
})

test('a label can name the dialog differently from the visible title', () => {
  render(<Modal title="Delete this Target Role?" label="Delete ML" onClose={() => {}}>x</Modal>)
  expect(screen.getByRole('dialog', { name: 'Delete ML' })).toBeInTheDocument()
})

test('is medium by default, and small and large are one prop away', () => {
  const { rerender } = render(<Modal title="T" onClose={() => {}}>x</Modal>)
  expect(screen.getByRole('dialog')).toHaveClass('ds-modal--md')
  rerender(<Modal title="T" size="sm" onClose={() => {}}>x</Modal>)
  expect(screen.getByRole('dialog')).toHaveClass('ds-modal--sm')
  rerender(<Modal title="T" size="lg" fixedHeight onClose={() => {}}>x</Modal>)
  expect(screen.getByRole('dialog')).toHaveClass('ds-modal--lg', 'ds-modal--fixed-height')
})

test('closes on Escape, on the close button and on the dark area, but not on a click inside', () => {
  const onClose = vi.fn()
  const { container } = render(
    <Modal title="T" onClose={onClose}>
      <p>Inside</p>
    </Modal>,
  )
  fireEvent.mouseDown(screen.getByText('Inside'))
  expect(onClose).not.toHaveBeenCalled()

  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)

  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(2)

  fireEvent.mouseDown(container.querySelector('.ds-modal__scrim')!)
  expect(onClose).toHaveBeenCalledTimes(3)
})

test('a bare modal has no header, only a close button, and is large and full height', () => {
  render(
    <Modal bare label="Preview of CV" onClose={() => {}}>
      <iframe title="pdf" />
    </Modal>,
  )
  const dialog = screen.getByRole('dialog', { name: 'Preview of CV' })
  expect(dialog).toHaveClass('ds-modal--bare', 'ds-modal--lg', 'ds-modal--fixed-height')
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(1)
})

test('moves focus into the modal, and gives it back when it closes', () => {
  const opener = document.createElement('button')
  document.body.append(opener)
  opener.focus()

  const { unmount } = render(<Modal title="T" onClose={() => {}}>x</Modal>)
  expect(screen.getByRole('dialog')).toHaveFocus()

  unmount()
  expect(opener).toHaveFocus()
  opener.remove()
})

test('a flush modal keeps its header but has no padding around the content', () => {
  render(<Modal title="T" flush onClose={() => {}}>x</Modal>)
  expect(screen.getByRole('dialog')).toHaveClass('ds-modal--flush')
  expect(screen.getByRole('heading', { name: 'T' })).toBeInTheDocument()
})
