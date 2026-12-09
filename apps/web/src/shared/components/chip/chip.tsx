import type { ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import { CloseIcon } from '../../icons/close-icon.tsx'
import './chip.css'

type ChipBase = {
  children: ReactNode
  /** accent marks something special, like the default CV. */
  tone?: 'neutral' | 'accent'
}

// A chip that can be removed must say what its remove button removes.
export type ChipProps = ChipBase &
  ({ onRemove?: undefined; removeLabel?: undefined } | { onRemove: () => void; removeLabel: string })

/** A small pill of information: a tag ("default"), or an applied filter with a remove button. */
export function Chip({ children, tone = 'neutral', onRemove, removeLabel }: ChipProps) {
  return (
    <span className={classNames('ds-chip', `ds-chip--${tone}`, onRemove && 'is-removable')}>
      <span>{children}</span>
      {onRemove && (
        <button type="button" className="ds-chip__remove" aria-label={removeLabel} title={removeLabel} onClick={onRemove}>
          <CloseIcon />
        </button>
      )}
    </span>
  )
}

/** A pill you press to turn something on or off (quick filters). Announced as pressed / not pressed. */
export function ToggleChip({
  pressed,
  onChange,
  children,
}: {
  pressed: boolean
  onChange: (pressed: boolean) => void
  children: ReactNode
}) {
  return (
    <button type="button" className="ds-chip ds-chip--toggle" aria-pressed={pressed} onClick={() => onChange(!pressed)}>
      {children}
    </button>
  )
}
