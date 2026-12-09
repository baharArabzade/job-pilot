import type { ReactNode } from 'react'
import { Text } from '../text/text.tsx'
import { DocumentEmptyIllustration } from '../../illustrations/document-empty-illustration.tsx'

/**
 * The same "nothing here yet" block everywhere: a picture, one line saying what is
 * missing, an optional sentence of help, and an optional action (usually the button
 * that fixes it).
 * - `compact`: a smaller picture and less padding, for an empty list inside a card.
 * - `illustration`: swap in another drawing when a screen needs one.
 */
export function EmptyState({
  title,
  description,
  action,
  compact = false,
  illustration,
}: {
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
  illustration?: ReactNode
}) {
  return (
    <div className={`emptystate${compact ? ' compact' : ''}`}>
      {illustration ?? <DocumentEmptyIllustration size={compact ? 56 : 112} />}
      <Text as="h3" variant={compact ? 'item' : 'heading'}>
        {title}
      </Text>
      {description && (
        <Text as="p" tone="muted" className="emptystate__description">
          {description}
        </Text>
      )}
      {action}
    </div>
  )
}
