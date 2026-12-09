import { useCallback, useEffect, useState } from 'react'
import { Button } from '../../shared/components/button/button.tsx'
import { EmptyState } from '../../shared/components/empty-state/empty-state.tsx'
import { ListCard } from '../../shared/components/list-card/list-card.tsx'
import { PdfPreview } from '../../shared/components/pdf-preview/pdf-preview.tsx'
import { Popup } from '../../shared/components/popup/popup.tsx'
import { PlusIcon } from '../../shared/icons/plus-icon.tsx'
import { AddCvForm } from './add-cv-form.tsx'
import { AddRoleForm } from './add-role-form.tsx'
import { ConfirmDeleteRole } from './confirm-delete-role.tsx'
import { CvRow } from './cv-row.tsx'
import { currentVersionOf, defaultVersionOf, fetchProfile, pdfFile, type Profile } from './profile.ts'
import { RolePopup } from './role-popup.tsx'
import { RoleRow } from './role-row.tsx'

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; profile: Profile }

// One open popup at a time.
type PopupState =
  | { kind: 'role'; roleId: string }
  | { kind: 'preview-default'; roleId: string }
  | { kind: 'preview-cv'; cvId: string }
  | { kind: 'add-cv'; roleName: string | null }
  | { kind: 'add-role' }
  | { kind: 'delete-role'; roleId: string }
  | null

/** The Profile screen: Target Roles and CVs, and the popups that act on them. */
export function ProfilePage() {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [popup, setPopup] = useState<PopupState>(null)
  const closePopup = useCallback(() => setPopup(null), [])

  useEffect(() => {
    fetchProfile()
      .then((profile) => setLoad({ status: 'ready', profile }))
      .catch(() => setLoad({ status: 'error' }))
  }, [])

  if (load.status === 'loading') {
    return (
      <section className="listpane">
        <p className="empty">Loading the Profile…</p>
      </section>
    )
  }
  if (load.status === 'error') {
    return (
      <section className="listpane">
        <p className="empty" role="alert">
          The Profile could not be loaded. Start the database and the API, then refresh.
        </p>
      </section>
    )
  }

  const { profile } = load
  const roleById = (id: string) => profile.targetRoles.find((role) => role.id === id)
  const cvById = (id: string) => profile.cvs.find((cv) => cv.id === id)

  /** After any change the API sends the whole Profile back; show it and close the popup. */
  const saved = (next: Profile) => {
    setLoad({ status: 'ready', profile: next })
    closePopup()
  }

  const openRole = popup?.kind === 'role' ? roleById(popup.roleId) : undefined
  const roleToDelete = popup?.kind === 'delete-role' ? roleById(popup.roleId) : undefined

  // "Preview the default CV" and a CV's own Preview open the same bare PDF popup.
  const previewRole = popup?.kind === 'preview-default' ? roleById(popup.roleId) : undefined
  const previewCv = popup?.kind === 'preview-cv' ? cvById(popup.cvId) : undefined
  const bare = previewRole
    ? { label: `Default CV for ${previewRole.name}`, version: defaultVersionOf(profile, previewRole) }
    : previewCv
      ? { label: `Preview of ${previewCv.name}`, version: currentVersionOf(previewCv) ?? null }
      : null

  return (
    <section className="listpane">
      <ListCard
        title="Target Roles"
        actions={
          <Button variant="primary" size="sm" icon={<PlusIcon />} onClick={() => setPopup({ kind: 'add-role' })}>
            Add role
          </Button>
        }
      >
        {profile.targetRoles.length === 0 && (
          <EmptyState compact title="No Target Roles yet" description="Add one now; its CV can come later." />
        )}
        {profile.targetRoles.map((role) => (
          <RoleRow
            key={role.id}
            role={role}
            onOpen={() => setPopup({ kind: 'role', roleId: role.id })}
            onPreviewDefault={() => setPopup({ kind: 'preview-default', roleId: role.id })}
            onAddCv={() => setPopup({ kind: 'add-cv', roleName: role.name })}
            onDelete={() => setPopup({ kind: 'delete-role', roleId: role.id })}
          />
        ))}
      </ListCard>

      <ListCard
        title="CVs"
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<PlusIcon />}
            onClick={() => setPopup({ kind: 'add-cv', roleName: null })}
          >
            Add CV
          </Button>
        }
      >
        {profile.cvs.length === 0 && (
          <EmptyState compact title="No CVs yet" description="Your Profile starts with your first CV." />
        )}
        {profile.cvs.map((cv) => (
          <CvRow
            key={cv.id}
            cv={cv}
            roleNames={cv.roleIds.flatMap((id) => roleById(id)?.name ?? [])}
            onPreview={() => setPopup({ kind: 'preview-cv', cvId: cv.id })}
          />
        ))}
      </ListCard>

      {openRole && (
        <RolePopup
          role={openRole}
          profile={profile}
          onProfile={(next) => setLoad({ status: 'ready', profile: next })}
          onAddCv={() => setPopup({ kind: 'add-cv', roleName: openRole.name })}
          onClose={closePopup}
        />
      )}

      {bare?.version && (
        <Popup label={bare.label} onClose={closePopup}>
          <PdfPreview file={pdfFile(bare.version)} />
        </Popup>
      )}

      {roleToDelete && (
        <Popup label={`Delete ${roleToDelete.name}`} title="Delete this Target Role?" onClose={closePopup}>
          <ConfirmDeleteRole role={roleToDelete} onDeleted={saved} onCancel={closePopup} />
        </Popup>
      )}

      {popup?.kind === 'add-role' && (
        <Popup label="Add a Target Role" title="Add a Target Role" onClose={closePopup}>
          <AddRoleForm onSaved={saved} />
        </Popup>
      )}

      {popup?.kind === 'add-cv' && (
        <Popup label="Add a CV" title="Add a CV" onClose={closePopup}>
          <AddCvForm profile={profile} startRole={popup.roleName} onSaved={saved} />
        </Popup>
      )}
    </section>
  )
}
