import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { classNames } from '../../class-names.ts'
import { Text } from '../text/text.tsx'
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
  selected = false,
}: {
  title: string
  meta?: string
  /** A smaller, lighter detail line, for information that should not draw the eye. */
  quietMeta?: boolean
  to?: string
  onOpen?: () => void
  actions?: ReactNode
  actionsOnHover?: boolean
  /** The row that is being shown elsewhere (a CV whose PDF is open). Marked for screen readers too. */
  selected?: boolean
}) {
  const content = (
    <>
      <Text as="h2" variant="item">
        {title}
      </Text>
      {meta && (
        <Text as="p" variant={quietMeta ? 'caption' : 'label'} tone={quietMeta ? 'quiet' : 'muted'} className="ds-row__meta">
          {meta}
        </Text>
      )}
    </>
  )

  return (
    <div className={classNames('ds-row', actionsOnHover && 'ds-row--reveal-actions', selected && 'ds-row--selected')}>
      {to ? (
        <Link className="ds-row__main" to={to}>
          {content}
        </Link>
      ) : onOpen ? (
        <button type="button" className="ds-row__main" aria-current={selected ? 'true' : undefined} onClick={onOpen}>
          {content}
        </button>
      ) : (
        <div className="ds-row__main">{content}</div>
      )}
      {actions && <div className="ds-row__actions">{actions}</div>}
    </div>
  )
}
