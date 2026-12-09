import { useState } from 'react'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { TextField } from '../../shared/components/text-field/text-field.tsx'
import { useAction } from '../../shared/hooks/use-action.ts'
import type { Profile } from './profile.ts'

/**
 * One name field and a Save button, for renaming a Target Role or a CV. The caller says what is
 * renamed (`label`, `hint`) and how (`rename`); renaming changes the name only.
 */
export function RenameForm({
  label,
  hint,
  currentName,
  rename,
  failureMessage,
  onSaved,
}: {
  label: string
  hint: string
  currentName: string
  rename: (name: string) => Promise<Profile>
  failureMessage: string
  onSaved: (profile: Profile) => void
}) {
  const [name, setName] = useState(currentName)
  const { busy, error, run } = useAction()

  async function save() {
    const next = await run(() => rename(name.trim()), failureMessage)
    if (next) onSaved(next)
  }

  return (
    <Stack
      as="form"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <TextField
        autoFocus
        label={label}
        hint={hint}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onFocus={(event) => event.target.select()}
      />
      <InlineError message={error} />
      <Inline justify="end">
        <Button type="submit" variant="primary" loading={busy} disabled={!name.trim() || name.trim() === currentName}>
          Save name
        </Button>
      </Inline>
    </Stack>
  )
}
