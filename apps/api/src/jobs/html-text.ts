/**
 * Turn posting HTML into text a person can read.
 * Paragraphs become blank lines. Bold stays as **markdown**, which the page renders.
 */
export function htmlToMarkdown(value: string): string {
  // Some career sites put the posting in JSON-LD as escaped HTML (&lt;p&gt;...).
  // Decode first so those tags are still tags when the replacements below run.
  const text = decodeEntities(value)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*h[1-6][^>]*>/gi, '\n\n**')
    .replace(/<\s*\/\s*h[1-6]\s*>/gi, '**\n\n')
    .replace(/<\s*(strong|b)[^>]*>/gi, '**')
    .replace(/<\s*\/\s*(strong|b)\s*>/gi, '**')
    .replace(/<\s*li[^>]*>/gi, '\n- ')
    .replace(/<\s*\/\s*(p|div|tr|section|article|ul|ol)\s*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')

  return decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\*\*[ \t]+\*\*/g, '')
    .replace(/\*{2,}[ \t]*/g, '**')
    .replace(/[ \t]*\*{2,}/g, '**')
    .replace(/^\*+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function decodeEntities(value: string): string {
  let text = value
  for (let pass = 0; pass < 2; pass += 1) {
    const next = text
      .replace(/&nbsp;|&#160;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, digits: string) => fromCodePoint(Number(digits)))
      .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => fromCodePoint(parseInt(hex, 16)))
    if (next === text) break
    text = next
  }
  return text
}

function fromCodePoint(code: number): string {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return ''
  return String.fromCodePoint(code)
}
