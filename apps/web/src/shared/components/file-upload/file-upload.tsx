import { useId, useRef, useState } from 'react'
import { classNames } from '../../class-names.ts'
import { formatBytes } from '../../format-bytes.ts'
import { FileIcon } from '../../icons/file-icon.tsx'
import { TrashIcon } from '../../icons/trash-icon.tsx'
import { UploadIcon } from '../../icons/upload-icon.tsx'
import { Button } from '../button/button.tsx'
import { Hint } from '../hint/hint.tsx'
import { IconButton } from '../icon-button/icon-button.tsx'
import { Stack } from '../stack/stack.tsx'
import { Text } from '../text/text.tsx'
import './file-upload.css'

/**
 * Choosing one file: drag it onto the box or click to browse. It is controlled, like an input:
 * the parent owns `file` and hears about a new one through `onChange`.
 *
 * - Empty: a drop area that says what is accepted.
 * - Chosen: a card with the name and size, and Replace and Remove.
 * - It checks the type and size itself and says why a file was refused, in place. A refused file
 *   never reaches `onChange`, and the file you already chose stays. The API still checks again.
 * - It only hands the file up. Showing it (a PDF preview, say) is the parent's job.
 */
export function FileUpload({
  label,
  file,
  onChange,
  accept,
  maxBytes,
  fileKind = 'file',
  prompt,
}: {
  /** What the file is, for screen readers: "CV PDF file". */
  label: string
  file: File | null
  onChange: (file: File | null) => void
  /** Same as the input's `accept`: types and extensions, like "application/pdf,.pdf". */
  accept: string
  /** The size limit in bytes. Leave out for no limit. */
  maxBytes?: number
  /** The name of the accepted kind, used in the hint and in error messages: "PDF". */
  fileKind?: string
  /** Replaces the default "Drop a PDF here, or click to choose one". */
  prompt?: string
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  const accepted = accept.split(',').map((part) => part.trim().toLowerCase())
  const matches = (candidate: File) =>
    accepted.some((rule) =>
      rule.startsWith('.')
        ? candidate.name.toLowerCase().endsWith(rule)
        : rule.endsWith('/*')
          ? candidate.type.startsWith(rule.slice(0, -1))
          : candidate.type === rule,
    )

  function choose(candidate: File | undefined) {
    if (!candidate) return
    if (!matches(candidate)) {
      setRefusal(`"${candidate.name}" is not a ${fileKind}. Only ${fileKind} files are accepted.`)
    } else if (maxBytes !== undefined && candidate.size > maxBytes) {
      setRefusal(`"${candidate.name}" is too big. The limit is ${formatBytes(maxBytes)}.`)
    } else {
      setRefusal(null)
      onChange(candidate)
    }
  }

  const rules = [fileKind === 'file' ? null : `${fileKind} only`, maxBytes === undefined ? null : `up to ${formatBytes(maxBytes)}`]
    .filter(Boolean)
    .join(', ')

  return (
    <Stack gap="sm">
      <input
        ref={input}
        id={id}
        className="ds-upload__input"
        type="file"
        accept={accept}
        aria-label={label}
        onChange={(event) => {
          choose(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {file ? (
        <div className="ds-upload__file">
          <span className="ds-upload__badge">
            <FileIcon />
          </span>
          <span className="ds-upload__details">
            <Text variant="item" truncate>
              {file.name}
            </Text>
            <Text variant="caption" tone="muted">
              {formatBytes(file.size)}
            </Text>
          </span>
          <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>
            Replace
          </Button>
          <IconButton icon={<TrashIcon />} label={`Remove ${file.name}`} tone="danger" size="sm" onClick={() => onChange(null)} />
        </div>
      ) : (
        <label
          htmlFor={id}
          className={classNames('ds-upload__zone', over && 'ds-upload__zone--over')}
          onDragOver={(event) => {
            event.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setOver(false)
            choose(event.dataTransfer.files[0])
          }}
        >
          <span className="ds-upload__badge ds-upload__badge--accent">
            <UploadIcon />
          </span>
          <Text variant="item">{prompt ?? `Drop a ${fileKind} here, or click to choose one`}</Text>
          {rules && (
            <Text variant="caption" tone="muted">
              {rules.charAt(0).toUpperCase() + rules.slice(1)}
            </Text>
          )}
        </label>
      )}

      {refusal && <Hint tone="error">{refusal}</Hint>}
    </Stack>
  )
}
