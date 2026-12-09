import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import './nav-item.css'

/** An entry in the side nav. Without `to` it is shown but cannot be opened yet. */
export function NavItem({ to, children }: { to?: string; children: ReactNode }) {
  if (!to) {
    return (
      <span className="ds-navitem is-disabled" role="link" aria-disabled="true">
        {children}
      </span>
    )
  }
  return (
    <NavLink to={to} className="ds-navitem">
      {children}
    </NavLink>
  )
}
