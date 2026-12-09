import type { ReactNode } from 'react'

/**
 * A titled card of rows, with the actions for the whole list (its add button, sort, …) in the header.
 * The Jobs list and each Profile section use it, so they look and behave the same.
 */
export function ListCard({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="listcard">
      <div className="listhead">
        <strong>{title}</strong>
        {actions && <div className="tools">{actions}</div>}
      </div>
      <div className="rows">{children}</div>
    </div>
  )
}
