import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { SplitView } from './split-view.tsx'

afterEach(cleanup)

test('renders the main pane first and the aside after it', () => {
  const { container } = render(<SplitView main={<p>The PDF</p>} aside={<p>The list</p>} />)
  const panes = container.querySelectorAll('.ds-split > div')
  expect(panes[0]).toContainElement(screen.getByText('The PDF'))
  expect(panes[1]).toContainElement(screen.getByText('The list'))
})
