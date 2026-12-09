import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { ListCard } from './list-card.tsx'

afterEach(cleanup)

test('shows the title, the header actions and the rows', () => {
  render(
    <ListCard title="CVs" actions={<button type="button">+ Add CV</button>}>
      <div>first row</div>
    </ListCard>,
  )
  expect(screen.getByText('CVs')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '+ Add CV' })).toBeInTheDocument()
  expect(screen.getByText('first row')).toBeInTheDocument()
})
