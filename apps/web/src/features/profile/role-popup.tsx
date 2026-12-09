import { useState } from 'react'
import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { Chip } from '../../shared/components/chip/chip.tsx'
import { EmptyState } from '../../shared/components/empty-state/empty-state.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { PdfPreview } from '../../shared/components/pdf-preview/pdf-preview.tsx'
import { Popup } from '../../shared/components/popup/popup.tsx'
import { PlusIcon } from '../../shared/icons/plus-icon.tsx'
import { currentVersionOf, makeDefaultCv, pdfFile, pdfUrl, type Cv, type Profile, type TargetRole } from './profile.ts'

/**
 * What opens when you click a Target Role: the table of its CVs and a preview of one.
 * - The Default CV is always the first row (change the order in `rows`).
 * - It starts selected, so the preview is never empty on open. Use `useState(null)` for
 *   `selectedId` to start with the placeholder instead.
 * - Fixed height (`tall`) so the popup does not jump between CVs.
 */
export function RolePopup({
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
      <Popup label={`CVs for ${role.name}`} title={role.name} tall onClose={onClose}>
        <EmptyState
          title="No CV for this role yet"
          description="Add one and it becomes this role's default CV."
          action={
            <Button variant="primary" icon={<PlusIcon />} onClick={onAddCv}>
              Add CV
            </Button>
          }
        />
      </Popup>
    )
  }

  return (
    <Popup label={`CVs for ${role.name}`} title={role.name} tall onClose={onClose}>
      <table className="cvtable">
        <thead>
          <tr>
            <th>CV</th>
            <th>Saved</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((cv) => {
            const version = currentVersionOf(cv)
            const isDefault = cv.id === role.defaultCvId
            return (
              <tr key={cv.id} aria-selected={cv.id === selectedId}>
                <td>
                  {cv.name}
                  {isDefault && (
                    <span className="role-default-chip">
                      <Chip tone="accent">default</Chip>
                    </span>
                  )}
                </td>
                <td>{version?.savedAt ?? ''}</td>
                <td className="actions">
                  {!isDefault && (
                    <Button variant="link" onClick={() => void makeDefault(cv)}>
                      Make default
                    </Button>
                  )}
                  <Button variant="link" onClick={() => setSelectedId(cv.id)}>
                    Preview
                  </Button>
                  {version && (
                    <a href={pdfUrl(version.id, { download: true })} download={version.fileName}>
                      Download
                    </a>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <InlineError message={error} />
      <div className="previewarea">
        {selectedVersion ? (
          // The table row already has Download, so the preview does not repeat it.
          <PdfPreview file={pdfFile(selectedVersion)} download={false} />
        ) : (
          <p className="empty">Choose Preview on a CV to see it here.</p>
        )}
      </div>
    </Popup>
  )
}
