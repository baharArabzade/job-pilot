import type { ReactNode } from 'react'
import { Text } from '../text/text.tsx'

/**
 * Small supporting text: help under a field, an empty note, or (tone `error`) what went wrong.
 * It has no margin of its own; the parent's Stack or Field decides the space around it.
 */
export function Hint({
  tone = 'muted',
  id,
  className,
  children,
}: {
  tone?: 'muted' | 'error'
  id?: string
  className?: string
  children: ReactNode
}) {
  return (
    <Text
      as="p"
      variant="caption"
      tone={tone === 'error' ? 'danger' : 'muted'}
      id={id}
      className={className}
      role={tone === 'error' ? 'alert' : undefined}
    >
      {children}
    </Text>
  )
}
