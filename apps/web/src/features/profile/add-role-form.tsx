import { useState } from 'react'
import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { addRole, type Profile } from './profile.ts'

export function AddRoleForm({ onSaved }: { onSaved: (profile: Profile) => void }) {
  const [name, setName] = useState('')
  const { busy, error, run } = useAction()

  async function save() {
    const next = await run(() => addRole(name.trim()), 'The Target Role could not be added.')
    if (next) onSaved(next)
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label className="field">
        <span>Role name</span>
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Frontend Engineer"
        />
      </label>
      <p className="note">You can add a CV for this role later.</p>
      <InlineError message={error} />
      <div className="row-actions">
        <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>
          Add role
        </Button>
      </div>
    </form>
  )
}
