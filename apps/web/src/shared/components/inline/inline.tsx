import type { ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import { spaceVar, type Space } from '../../space.ts'
import './inline.css'

/**
 * Lays its children out side by side with one even gap, wrapping when there is no room:
 * a row of buttons, a field with its button. The horizontal twin of <Stack>.
 */
export function Inline({
  gap = 'sm',
  align = 'center',
  justify = 'start',
  className,
  children,
}: {
  gap?: Space
  align?: 'start' | 'center' | 'end' | 'stretch'
  justify?: 'start' | 'end' | 'between'
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={classNames('ds-inline', `ds-inline--justify-${justify}`, className)}
      style={{ gap: spaceVar(gap), alignItems: align === 'start' || align === 'end' ? `flex-${align}` : align }}
    >
      {children}
    </div>
  )
}
