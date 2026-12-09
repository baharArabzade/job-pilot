import { useState } from 'react'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { TextField } from '../../shared/components/text-field/text-field.tsx'
import { useAction } from '../../shared/hooks/use-action.ts'
import { renameRole, type Profile, type TargetRole } from './profile.ts'

/** Renaming changes the name only: the role keeps its CVs and its Default CV. */
export function RenameRoleForm({ role, onSaved }: { role: TargetRole; onSaved: (profile: Profile) => void }) {
  const [name, setName] = useState(role.name)
  const { busy, error, run } = useAction()

  async function save() {
    const next = await run(() => renameRole(role.id, name.trim()), 'The Target Role could not be renamed.')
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
        hint="Its CVs and its default CV stay as they are."
        value={name}
        onChange={(event) => setName(event.target.value)}
        onFocus={(event) => event.target.select()}
      />
      <InlineError message={error} />
      <Inline justify="end">
        <Button type="submit" variant="primary" loading={busy} disabled={!name.trim() || name.trim() === role.name}>
          Save name
        </Button>
      </Inline>
    </Stack>
  )
}
