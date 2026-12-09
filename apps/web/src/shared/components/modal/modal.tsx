import { useEffect, useRef, type ReactNode } from 'react'
import { classNames } from '../../class-names.ts'
import { CloseIcon } from '../../icons/close-icon.tsx'
import { IconButton } from '../icon-button/icon-button.tsx'
import { Text } from '../text/text.tsx'
import './modal.css'

export type ModalSize = 'sm' | 'md' | 'lg'

type ModalProps = {
  /**
   * How wide the modal is. Pick by the content, not by the screen:
   * - `sm`: a question or a one-field form (confirm a delete, add a name).
   * - `md` (default): a normal form.
   * - `lg`: something to look at (a PDF), or two panes side by side.
   * On a small screen every size shrinks to fit.
   */
  size?: ModalSize
  /** A fixed height, so the modal does not jump when its content changes (for example when switching tabs or rows). */
  fixedHeight?: boolean
  /** No padding around the content, so it can run edge to edge (a SplitView, a PDF). The header, if any, stays. */
  flush?: boolean
  onClose: () => void
  children: ReactNode
} & (
  | {
      /** A header with the title and a close button. The title is also the dialog's name unless `label` says otherwise. */
      title: string
      label?: string
      bare?: false
    }
  | {
      /** No header and no padding: the content fills the modal, with only a small close button on top. For a PDF. Always full height. */
      bare: true
      title?: undefined
      /** There is no title to name the dialog, so a bare modal must say what it is. */
      label: string
    }
)

/**
 * The one modal of the app: it covers the page with a dark area and puts a box in the middle.
 * It renders `children` inside the box.
 *
 * What it does for you: closes on Escape, on a click on the dark area and on its close button,
 * moves focus into the box when it opens and back to where it was when it closes.
 * What it does not do: decide what is inside. A form or a question brings its own buttons.
 */
export function Modal({ size = 'md', fixedHeight = false, flush = false, bare = false, title, label, onClose, children }: ModalProps) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement
    box.current?.focus()
    return () => {
      if (before instanceof HTMLElement) before.focus()
    }
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="ds-modal__scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={box}
        className={classNames(
          'ds-modal',
          `ds-modal--${bare ? 'lg' : size}`,
          (fixedHeight || bare) && 'ds-modal--fixed-height',
          (flush || bare) && 'ds-modal--flush',
          bare && 'ds-modal--bare',
        )}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? title}
        tabIndex={-1}
      >
        {bare ? (
          <IconButton className="ds-modal__close" icon={<CloseIcon />} label="Close" size="sm" onClick={onClose} />
        ) : (
          <div className="ds-modal__header">
            <Text as="h2" variant="title">
              {title}
            </Text>
            <IconButton icon={<CloseIcon />} label="Close" size="sm" onClick={onClose} />
          </div>
        )}
        <div className="ds-modal__body">{children}</div>
      </div>
    </div>
  )
}
