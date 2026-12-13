import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { SelectionCard } from './selection-card.tsx'

afterEach(cleanup)

test('empty: the title says what is missing, and the slot label is only the accessible name', () => {
  render(
    <SelectionCard
      state="empty"
      icon={<svg />}
      label="CV for this Job"
      title="No CV chosen yet"
      description="Pick one of your CVs below."
    />,
  )
  const card = screen.getByRole('region', { name: 'CV for this Job' })
  expect(card).toHaveTextContent('No CV chosen yet')
  expect(card).toHaveTextContent('Pick one of your CVs below.')
  expect(card).not.toHaveTextContent('CV for this Job')
  expect(screen.getByRole('heading')).not.toHaveTextContent('(chosen)')
})

test('chosen: the slot label shows above the title, and the title is announced as chosen', () => {
  render(
    <SelectionCard
      state="chosen"
      icon={<svg />}
      label="Cover Letter for this Job"
      title="Letter 2 · written with AI"
      actions={<button type="button">Copy</button>}
    >
      <p>Dear hiring team</p>
    </SelectionCard>,
  )
  const card = screen.getByRole('region', { name: 'Cover Letter for this Job' })
  expect(card).toHaveTextContent('Cover Letter for this Job')
  expect(screen.getByRole('heading')).toHaveTextContent('Letter 2 · written with AI (chosen)')
  expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
  expect(card).toHaveTextContent('Dear hiring team')
})
