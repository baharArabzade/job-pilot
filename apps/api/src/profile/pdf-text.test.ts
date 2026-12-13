import { expect, test } from 'vitest'
import { tinyPdf } from '../test/tiny-pdf.ts'
import { pdfText } from './pdf-text.ts'

test('reads the text out of a PDF', async () => {
  const text = await pdfText(tinyPdf(['Bahar Arabzade', 'Frontend Engineer']))

  expect(text).toContain('Bahar Arabzade')
  expect(text).toContain('Frontend Engineer')
})

test('leaves the caller\'s bytes usable', async () => {
  const bytes = tinyPdf(['Hello'])
  await pdfText(bytes)

  expect(bytes.byteLength).toBeGreaterThan(0)
})
