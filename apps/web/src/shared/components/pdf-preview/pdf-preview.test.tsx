import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { PdfPreview } from './pdf-preview.tsx'

afterEach(cleanup)

test('shows the PDF in a frame named after the file, with no buttons of its own', () => {
  render(<PdfPreview file={{ name: 'cv.pdf', url: '/show' }} />)
  expect(screen.getByTitle('Preview of cv.pdf')).toHaveAttribute('src', '/show')
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
