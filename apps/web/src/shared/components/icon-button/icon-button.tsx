import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import './icon-button.css'

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  /** The icon to draw. */
  icon: ReactNode
  /** What the button does. Required: an icon alone tells a screen reader nothing. */
  label: string
  /** danger is for destructive actions (delete). */
  tone?: 'neutral' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

/** A button that is only an icon (delete, close). Always has a name and a tooltip. */
export function IconButton({
  icon,
  label,
  tone = 'neutral',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={classNames('ds-iconbutton', `ds-iconbutton--${tone}`, `ds-iconbutton--${size}`, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      {icon}
    </button>
  )
}
