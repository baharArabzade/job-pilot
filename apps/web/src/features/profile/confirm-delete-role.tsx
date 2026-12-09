import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { cvCountLabel, deleteRole, type Profile, type TargetRole } from './profile.ts'

/** Deleting a role removes the role only. Say so, so nobody thinks their CVs are going. */
export function ConfirmDeleteRole({
  role,
  onDeleted,
  onCancel,
}: {
  role: TargetRole
  onDeleted: (profile: Profile) => void
  onCancel: () => void
}) {
  const { busy, error, run } = useAction()

  async function confirm() {
    const next = await run(() => deleteRole(role.id), 'The Target Role could not be deleted.')
    if (next) onDeleted(next)
  }

  return (
    <Stack>
      <p>
        Delete <strong>{role.name}</strong>?{' '}
        {role.cvIds.length > 0
          ? `Its ${cvCountLabel(role.cvIds.length)} stay in your CVs list; they just stop being for this role.`
          : 'It has no CVs.'}
      </p>
      <InlineError message={error} />
      <Inline justify="end">
        <Button variant="decline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" loading={busy} onClick={() => void confirm()}>
          Delete role
        </Button>
      </Inline>
    </Stack>
  )
}
