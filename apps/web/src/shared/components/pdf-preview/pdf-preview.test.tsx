import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { PdfPreview } from './pdf-preview.tsx'

afterEach(cleanup)

test('shows the PDF and one plain Download link', () => {
  render(<PdfPreview file={{ name: 'cv.pdf', url: '/show', downloadUrl: '/save' }} />)
  expect(screen.getByTitle('Preview of cv.pdf')).toHaveAttribute('src', '/show')
  const link = screen.getByRole('link', { name: 'Download' })
  expect(link).toHaveAttribute('href', '/save')
  expect(link).toHaveAttribute('download', 'cv.pdf')
})

test('downloads from the same address when no separate download address is given', () => {
  render(<PdfPreview file={{ name: 'cv.pdf', url: '/show' }} />)
  expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('href', '/show')
})

test('can hide the Download link', () => {
  render(<PdfPreview file={{ name: 'cv.pdf', url: '/show' }} download={false} />)
  expect(screen.queryByRole('link', { name: 'Download' })).not.toBeInTheDocument()
})
