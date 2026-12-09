import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from '../../icons/close-icon.tsx'
import { IconButton } from '../icon-button/icon-button.tsx'

/**
 * One popup for the whole app: the Add CV form, the role popup and the bare PDF preview.
 * Escape and a click on the dark area close it.
 * - `title` set: a header with the title and a close button.
 * - `title` not set (bare): only a small close button, for a popup that is just a PDF.
 * - `tall`: fixed height, so the popup does not jump when its content changes.
 */
export function Popup({
  label,
  title,
  tall = false,
  onClose,
  children,
}: {
  label: string
  title?: string
  tall?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    box.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={box}
        className={`modal${tall ? ' tall' : ''}${title ? '' : ' bare'}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {title ? (
          <div className="mhead">
            <h2>{title}</h2>
            <IconButton icon={<CloseIcon />} label="Close" size="sm" onClick={onClose} />
          </div>
        ) : (
          <IconButton className="popup-close" icon={<CloseIcon />} label="Close" size="sm" onClick={onClose} />
        )}
        <div className="mbody">{children}</div>
      </div>
    </div>
  )
}
