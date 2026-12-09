import { useState } from 'react'
import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { Chip } from '../../shared/components/chip/chip.tsx'
import { EmptyState } from '../../shared/components/empty-state/empty-state.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { SplitView } from '../../shared/components/split-view/split-view.tsx'
import { PdfPreview } from '../../shared/components/pdf-preview/pdf-preview.tsx'
import { ListRow } from '../../shared/components/list-row/list-row.tsx'
import { Modal } from '../../shared/components/modal/modal.tsx'
import { PlusIcon } from '../../shared/icons/plus-icon.tsx'
import { currentVersionOf, makeDefaultCv, pdfFile, type Cv, type Profile, type TargetRole } from './profile.ts'

/**
 * What opens when you click a Target Role: the table of its CVs and a preview of one.
 * - The Default CV is always the first row (change the order in `rows`).
 * - It starts selected, so the preview is never empty on open. Use `useState(null)` for
 *   `selectedId` to start with the placeholder instead.
 * - Fixed height (`fixedHeight`) so the modal does not jump between CVs.
 */
export function RoleModal({
  role,
  profile,
  onProfile,
  onAddCv,
  onClose,
}: {
  role: TargetRole
  profile: Profile
  onProfile: (profile: Profile) => void
  onAddCv: () => void
  onClose: () => void
}) {
  const [selectedId, setSelectedId] = useState<string | null>(role.defaultCvId)
  const { error, run } = useAction()

  const rows = role.cvIds
    .map((id) => profile.cvs.find((cv) => cv.id === id))
    .filter((cv): cv is Cv => cv !== undefined)
    .sort((a, b) => Number(b.id === role.defaultCvId) - Number(a.id === role.defaultCvId))

  const selected = rows.find((cv) => cv.id === selectedId)
  const selectedVersion = selected && currentVersionOf(selected)

  async function makeDefault(cv: Cv) {
    const next = await run(() => makeDefaultCv(role.id, cv.id), 'The default CV could not be changed.')
    if (next) onProfile(next)
  }

  if (rows.length === 0) {
    return (
      <Modal size="lg" fixedHeight label={`CVs for ${role.name}`} title={role.name} onClose={onClose}>
        <EmptyState
          title="No CV for this role yet"
          description="Add one and it becomes this role's default CV."
          action={
            <Button variant="primary" icon={<PlusIcon />} onClick={onAddCv}>
              Add CV
            </Button>
          }
        />
      </Modal>
    )
  }

  return (
    <Modal size="lg" fixedHeight flush label={`CVs for ${role.name}`} title={role.name} onClose={onClose}>
      <SplitView
        main={
          selectedVersion ? (
            <PdfPreview file={pdfFile(selectedVersion)} />
          ) : (
            <p className="empty role-preview-empty">Choose a CV on the right to see it here.</p>
          )
        }
        aside={
          <>
            {rows.map((cv) => {
              const version = currentVersionOf(cv)
              const isDefault = cv.id === role.defaultCvId
              return (
                <ListRow
                  key={cv.id}
                  title={cv.name}
                  meta={version ? `Saved ${version.savedAt}` : undefined}
                  selected={cv.id === selectedId}
                  onOpen={() => setSelectedId(cv.id)}
                  actions={
                    isDefault ? (
                      <Chip tone="accent">default</Chip>
                    ) : (
                      <Button variant="link" onClick={() => void makeDefault(cv)}>
                        Make default
                      </Button>
                    )
                  }
                />
              )
            })}
            <div className="role-cvs-error">
              <InlineError message={error} />
            </div>
          </>
        }
      />
    </Modal>
  )
}
