import { expect, test } from 'vitest'
import { formatBytes } from './format-bytes.ts'

test('shows a size a person can read', () => {
  expect(formatBytes(900)).toBe('900 B')
  expect(formatBytes(2048)).toBe('2 KB')
  expect(formatBytes(1536)).toBe('1.5 KB')
  expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB')
})
