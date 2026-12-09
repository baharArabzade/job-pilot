import type { FormEventHandler, ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import { spaceVar, type Space } from '../../space.ts'
import './stack.css'

/**
 * Lays its children out top to bottom with one even gap. This is how vertical space is made:
 * children never add their own margin (see the spacing rules in styles/tokens.css).
 * Use `as="form"` for a form, so the form itself is the stack.
 */
export function Stack({
  gap = 'lg',
  as = 'div',
  className,
  onSubmit,
  children,
}: {
  gap?: Space
  as?: 'div' | 'form'
  className?: string
  onSubmit?: FormEventHandler<HTMLFormElement>
  children: ReactNode
}) {
  const props = { className: classNames('ds-stack', className), style: { gap: spaceVar(gap) } }
  if (as === 'form') {
    return (
      <form {...props} onSubmit={onSubmit}>
        {children}
      </form>
    )
  }
  return <div {...props}>{children}</div>
}
