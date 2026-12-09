import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { classNames } from '../../class-names.ts'
import './list-row.css'

/**
 * One row of a ListCard: a title, a line of detail under it, and buttons on the right.
 * The title area is a link (`to`), a button (`onOpen`), or plain text, depending on what
 * pressing it should do. `actionsOnHover` hides the buttons until the row is hovered or focused
 * (always shown on touch screens, which cannot hover).
 */
export function ListRow({
  title,
  meta,
  quietMeta = false,
  to,
  onOpen,
  actions,
  actionsOnHover = false,
}: {
  title: string
  meta?: string
  /** A smaller, lighter detail line, for information that should not draw the eye. */
  quietMeta?: boolean
  to?: string
  onOpen?: () => void
  actions?: ReactNode
  actionsOnHover?: boolean
}) {
  const content = (
    <>
      <h2>{title}</h2>
      {meta && <p className={classNames('ds-row__meta', quietMeta && 'is-quiet')}>{meta}</p>}
    </>
  )

  return (
    <div className={classNames('ds-row', actionsOnHover && 'ds-row--reveal-actions')}>
      {to ? (
        <Link className="ds-row__main" to={to}>
          {content}
        </Link>
      ) : onOpen ? (
        <button type="button" className="ds-row__main" onClick={onOpen}>
          {content}
        </button>
      ) : (
        <div className="ds-row__main">{content}</div>
      )}
      {actions && <div className="ds-row__actions">{actions}</div>}
    </div>
  )
}
