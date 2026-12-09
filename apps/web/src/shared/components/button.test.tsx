import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Button } from './button.tsx'
import { IconButton } from './icon-button.tsx'

afterEach(cleanup)

test('is a plain button by default: secondary, medium, and it never submits a form by accident', () => {
  render(<Button>Preview</Button>)
  const button = screen.getByRole('button', { name: 'Preview' })
  expect(button).toHaveAttribute('type', 'button')
  expect(button).toHaveClass('ds-button--secondary', 'ds-button--md')
})

test('each variant and size picks its own style', () => {
  render(
    <>
      <Button variant="primary">Save</Button>
      <Button variant="danger">Delete</Button>
      <Button variant="decline" size="sm">
        Cancel
      </Button>
      <Button variant="link">Make default</Button>
    </>,
  )
  expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('ds-button--primary')
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('ds-button--danger')
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('ds-button--decline', 'ds-button--sm')
  expect(screen.getByRole('button', { name: 'Make default' })).toHaveClass('ds-button--link')
})

test('shows an icon before the label, and it is not part of the button name', () => {
  render(<Button icon={<svg data-testid="icon" aria-hidden="true" />}>Add CV</Button>)
  expect(screen.getByRole('button', { name: 'Add CV' })).toContainElement(screen.getByTestId('icon'))
})

test('while loading it shows a spinner instead of the icon, is announced as busy, and ignores clicks', () => {
  const onClick = vi.fn()
  const { container } = render(
    <Button loading icon={<svg data-testid="icon" aria-hidden="true" />} onClick={onClick}>
      Save CV
    </Button>,
  )
  const button = screen.getByRole('button', { name: 'Save CV' })
  expect(button).toBeDisabled()
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(container.querySelector('.ds-button__spinner')).not.toBeNull()
  expect(screen.queryByTestId('icon')).not.toBeInTheDocument()
  fireEvent.click(button)
  expect(onClick).not.toHaveBeenCalled()
})

test('submits a form only when it is a submit button', () => {
  const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
  render(
    <form onSubmit={onSubmit}>
      <Button>Not a submit</Button>
      <Button type="submit" variant="primary">
        Save
      </Button>
    </form>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Not a submit' }))
  expect(onSubmit).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSubmit).toHaveBeenCalledOnce()
})

test('an icon button always has a name and a tooltip from its label', () => {
  const onClick = vi.fn()
  render(<IconButton icon={<svg aria-hidden="true" />} label="Delete the Target Role ML" tone="danger" onClick={onClick} />)
  const button = screen.getByRole('button', { name: 'Delete the Target Role ML' })
  expect(button).toHaveAttribute('title', 'Delete the Target Role ML')
  expect(button).toHaveClass('ds-iconbutton--danger')
  fireEvent.click(button)
  expect(onClick).toHaveBeenCalledOnce()
})
