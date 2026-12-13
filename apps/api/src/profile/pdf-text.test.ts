import { expect, test } from 'vitest'
import { pdfText } from './pdf-text.ts'

/** A one-page PDF with two lines of text, built by hand so the test needs no fixture file. */
function tinyPdf(lines: string[]): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td ${lines.map((l, i) => `${i ? '0 -16 Td ' : ''}(${l}) Tj`).join(' ')} ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let body = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((obj, i) => {
    offsets.push(body.length)
    body += `${i + 1} 0 obj\n${obj}\nendobj\n`
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  body += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new TextEncoder().encode(body)
}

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
