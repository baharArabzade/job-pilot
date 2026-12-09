import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import './button.css'

/**
 * - primary:   the one main action of a screen or form (Save CV, Add role).
 * - secondary: any other action; the default (Preview, Refresh, ← Jobs).
 * - danger:    confirms something destructive (Delete role).
 * - decline:   backs out of something without doing it (Cancel).
 * - link:      reads as text inside a sentence or a table (Make default, Clear).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'decline' | 'link'
export type ButtonSize = 'sm' | 'md'

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Shown before the label. Replaced by a spinner while `loading`. */
  icon?: ReactNode
  /** Shows a spinner and blocks clicks while work is running. */
  loading?: boolean
  children: ReactNode
}

/**
 * The one button of the app. Anything a person presses to do something is a Button
 * (or an IconButton / Chip / MenuItem); no screen writes a bare <button>.
 * `className` is for layout only (spacing, alignment), never for colours.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classNames('ds-button', `ds-button--${variant}`, `ds-button--${size}`, loading && 'is-loading', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="ds-button__spinner" aria-hidden="true" /> : icon}
      {children}
    </button>
  )
}
