import { useState } from 'react'
import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { TextField } from '../../shared/components/text-field/text-field.tsx'
import { addRole, type Profile } from './profile.ts'

export function AddRoleForm({ onSaved }: { onSaved: (profile: Profile) => void }) {
  const [name, setName] = useState('')
  const { busy, error, run } = useAction()

  async function save() {
    const next = await run(() => addRole(name.trim()), 'The Target Role could not be added.')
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
        label="Role name"
        hint="You can add a CV for this role later."
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="e.g. Frontend Engineer"
      />
      <InlineError message={error} />
      <Inline justify="end">
        <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>
          Add role
        </Button>
      </Inline>
    </Stack>
  )
}
