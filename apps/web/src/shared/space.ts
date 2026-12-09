/** The spacing scale. The values live in styles/tokens.css; this is the list of names a component can ask for. */
export type Space = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

/** `spaceVar('lg')` → `var(--space-lg)`, for the few places a size is passed as a prop (Stack, Inline). */
export function spaceVar(space: Space): string {
  return `var(--space-${space})`
}
