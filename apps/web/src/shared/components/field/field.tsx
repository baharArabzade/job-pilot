import type { ReactNode } from 'react'
import { Hint } from '../hint/hint.tsx'
import { Text } from '../text/text.tsx'
import './field.css'

/**
 * A label, one control, and optional help, stacked tightly. TextField and TextAreaField are built on it;
 * use it directly for something that is not a text box (then there is no `labelFor`).
 */
export function Field({
  label,
  labelFor,
  hideLabel = false,
  hint,
  hintId,
  children,
}: {
  label: string
  /** The id of the control, so clicking the label focuses it and screen readers read it. */
  labelFor?: string
  /** Keep the label for screen readers but do not show it (a field whose purpose is clear from its place). */
  hideLabel?: boolean
  hint?: ReactNode
  hintId?: string
  children: ReactNode
}) {
  return (
    <div className="ds-field">
      <Text
        as={labelFor ? 'label' : 'span'}
        variant="label"
        tone="muted"
        className={hideLabel ? 'ds-visually-hidden' : undefined}
        {...(labelFor ? { htmlFor: labelFor } : {})}
      >
        {label}
      </Text>
      {children}
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  )
}
