/** Joins class names, skipping the ones that are off: classNames('a', isOn && 'b') → 'a b'. */
export function classNames(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
