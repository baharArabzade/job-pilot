import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { expect, test } from 'vitest'

const SRC = join(__dirname, '..')

function filesIn(dir: string, matches: (name: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return filesIn(path, matches)
    return matches(name) ? [path] : []
  })
}

const sourceFiles = (dir: string) => filesIn(dir, (name) => /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name))

// The rule of the design system: a screen never writes its own <button>.
// It uses Button, IconButton, Chip, ToggleChip, MenuItem or ListRow, which live in shared/components.
test('no screen writes a bare <button>; only the design-system components do', () => {
  const offenders = sourceFiles(SRC)
    .filter((file) => !relative(SRC, file).startsWith(join('shared', 'components')))
    .filter((file) => /<button[\s>]/.test(readFileSync(file, 'utf8')))
    .map((file) => relative(SRC, file))
  expect(offenders).toEqual([])
})

// The spacing rule (see styles/tokens.css): every gap, margin and padding in a design-system
// component is a --space-* step, or 0. A loose `0.7rem` or `12px` fails here.
test('design-system components take their spacing from the scale', () => {
  const spacing = /^\s*(gap|row-gap|column-gap|margin[a-z-]*|padding[a-z-]*)\s*:\s*([^;]+);/gm
  const offenders = filesIn(join(SRC, 'shared', 'components'), (name) => name.endsWith('.css')).flatMap((file) => {
    const css = readFileSync(file, 'utf8')
    return [...css.matchAll(spacing)]
      .filter(([, , value]) => /\d*\.?\d+(px|rem|em)/.test(value) && !/^0(px|rem|em)?$/.test(value.trim()))
      .map(([line]) => `${relative(SRC, file)}: ${line.trim()}`)
  })
  expect(offenders).toEqual([])
})

// The type rule (see styles/tokens.css): sizes and weights in a design-system component come from
// the --text-* and --weight-* tokens (or `inherit`). A loose `13px` or `600` fails here.
test('design-system components take their type sizes and weights from the scale', () => {
  const type = /^\s*(font-size|font-weight|font)\s*:\s*([^;]+);/gm
  const offenders = filesIn(join(SRC, 'shared', 'components'), (name) => name.endsWith('.css')).flatMap((file) => {
    const css = readFileSync(file, 'utf8')
    return [...css.matchAll(type)]
      .filter(([, , value]) => {
        const withoutTokens = value.replace(/var\(--[a-z0-9-]+\)/g, '')
        return /\d+(\.\d+)?(px|rem|em)|\b\d{3}\b/.test(withoutTokens)
      })
      .map(([line]) => `${relative(SRC, file)}: ${line.trim()}`)
  })
  expect(offenders).toEqual([])
})
