import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Field } from '../field/field.tsx'
import './text-field.css'

type Shared = {
  label: string
  hideLabel?: boolean
  /** Help shown under the box, and read out with it. */
  hint?: ReactNode
}

/** A one-line text box with its label (and optional hint). Pass `type`, `value`, `onChange` like on an `<input>`. */
export function TextField({
  label,
  hideLabel,
  hint,
  ...input
}: Shared & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'>) {
  const id = useId()
  return (
    <Field label={label} labelFor={id} hideLabel={hideLabel} hint={hint} hintId={`${id}-hint`}>
      <input id={id} className="ds-textbox" aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
    </Field>
  )
}

/** The same, for several lines of text. */
export function TextAreaField({
  label,
  hideLabel,
  hint,
  ...textarea
}: Shared & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'className'>) {
  const id = useId()
  return (
    <Field label={label} labelFor={id} hideLabel={hideLabel} hint={hint} hintId={`${id}-hint`}>
      <textarea id={id} className="ds-textbox ds-textbox--multiline" aria-describedby={hint ? `${id}-hint` : undefined} {...textarea} />
    </Field>
  )
}
