import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { deleteCv, type Cv, type Profile } from './profile.ts'

/** Deleting a CV is for good (its PDF goes too), and roles that used it as default switch. Say both. */
export function ConfirmDeleteCv({
  cv,
  profile,
  onDeleted,
  onCancel,
}: {
  cv: Cv
  profile: Profile
  onDeleted: (profile: Profile) => void
  onCancel: () => void
}) {
  const { busy, error, run } = useAction()
  const defaultOf = profile.targetRoles.filter((role) => role.defaultCvId === cv.id)

  async function confirm() {
    const next = await run(() => deleteCv(cv.id), 'The CV could not be deleted.')
    if (next) onDeleted(next)
  }

  return (
    <Stack>
      <p>
        Delete <strong>{cv.name}</strong> for good? Its PDF is removed too. Your Target Roles stay.
      </p>
      {defaultOf.length > 0 && (
        <p>
          It is the default CV of {defaultOf.map((role) => role.name).join(', ')}. Each of them will use its newest
          remaining CV instead, or have none.
        </p>
      )}
      <InlineError message={error} />
      <Inline justify="end">
        <Button variant="decline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" loading={busy} onClick={() => void confirm()}>
          Delete CV
        </Button>
      </Inline>
    </Stack>
  )
}
