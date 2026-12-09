import type { ButtonHTMLAttributes, ReactNode } from 'react'
import './menu-item.css'

/** One choice in a list or dropdown (sort order, filter sets). `selected` marks the current one. */
export function MenuItem({
  selected = false,
  children,
  type = 'button',
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { selected?: boolean; children: ReactNode }) {
  return (
    <button type={type} className="ds-menuitem" aria-current={selected ? 'true' : undefined} {...rest}>
      {children}
    </button>
  )
}
