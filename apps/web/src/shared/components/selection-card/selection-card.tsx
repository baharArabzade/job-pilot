import type { ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import { CheckIcon } from '../../icons/check-icon.tsx'
import { Text } from '../text/text.tsx'
import './selection-card.css'

/**
 * What has been picked for one slot, such as the CV or the Cover Letter for a Job.
 * It has two states, told apart by shape and colour, never by a badge:
 *
 * - `empty`:  a dashed outline and a grey icon. `title` says what is missing ("No CV chosen yet"),
 *             `description` says how to fill it.
 * - `chosen`: a solid card with an accent edge and a tick on the icon. `label` names the slot
 *             ("CV for this Job") above `title`, which names what was picked.
 *
 * `actions` sit on the right (Copy, Change). `children` is shown under the head, only when chosen
 * makes sense (a preview of the letter, say). The card has no outer margin.
 */
export function SelectionCard({
  state,
  icon,
  label,
  title,
  description,
  actions,
  children,
}: {
  state: 'empty' | 'chosen'
  /** A 24×24 icon for the kind of thing (a file, an envelope). */
  icon: ReactNode
  /** The slot's name. Shown above the title when chosen; always the card's accessible name. */
  label: string
  title: string
  description?: string
  actions?: ReactNode
  children?: ReactNode
}) {
  const chosen = state === 'chosen'
  return (
    <section className={classNames('ds-selection', `ds-selection--${state}`)} aria-label={label}>
      <div className="ds-selection__head">
        <span className="ds-selection__icon" aria-hidden="true">
          {icon}
          {chosen && (
            <span className="ds-selection__tick">
              <CheckIcon />
            </span>
          )}
        </span>
        <div className="ds-selection__text">
          {chosen && (
            <Text variant="caption" tone="muted">
              {label}
            </Text>
          )}
          <Text as="h3" variant="heading">
            {title}
            {chosen && <span className="ds-visually-hidden"> (chosen)</span>}
          </Text>
          {description && (
            <Text as="p" variant="label" tone="muted">
              {description}
            </Text>
          )}
        </div>
        {actions && <div className="ds-selection__actions">{actions}</div>}
      </div>
      {children && <div className="ds-selection__body">{children}</div>}
    </section>
  )
}
