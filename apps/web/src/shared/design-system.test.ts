import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { expect, test } from 'vitest'

const SRC = join(__dirname, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : []
  })
}

// The rule of the design system: a screen never writes its own <button>.
// It uses Button, IconButton, Chip, ToggleChip, MenuItem or ListRow, which live in shared/components.
test('no screen writes a bare <button>; only the design-system components do', () => {
  const offenders = sourceFiles(SRC)
    .filter((file) => !relative(SRC, file).startsWith(join('shared', 'components')))
    .filter((file) => /<button[\s>]/.test(readFileSync(file, 'utf8')))
    .map((file) => relative(SRC, file))
  expect(offenders).toEqual([])
})
