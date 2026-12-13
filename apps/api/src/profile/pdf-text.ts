import { extractText, getDocumentProxy } from 'unpdf'

/**
 * The text of a CV PDF, for the AI. The model reads text, not the PDF itself:
 * smaller requests, and the same text can be shown or cached later.
 * A scanned CV (an image with no text layer) comes back empty; there is no OCR.
 */
export async function pdfText(bytes: Uint8Array): Promise<string> {
  // pdf.js takes ownership of the buffer, so it gets a copy.
  const pdf = await getDocumentProxy(new Uint8Array(bytes))
  const { text } = await extractText(pdf, { mergePages: true })
  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
