import { useCallback, useEffect, useState } from 'react'
import { Button } from '../../shared/components/button/button.tsx'
import { EmptyState } from '../../shared/components/empty-state/empty-state.tsx'
import { ListCard } from '../../shared/components/list-card/list-card.tsx'
import { PdfPreview } from '../../shared/components/pdf-preview/pdf-preview.tsx'
import { Modal } from '../../shared/components/modal/modal.tsx'
import { PlusIcon } from '../../shared/icons/plus-icon.tsx'
import { AddCvForm } from './add-cv-form.tsx'
import { AddRoleForm } from './add-role-form.tsx'
import { ConfirmDeleteCv } from './confirm-delete-cv.tsx'
import { ConfirmDeleteRole } from './confirm-delete-role.tsx'
import { CvRow } from './cv-row.tsx'
import {
  currentVersionOf,
  defaultVersionOf,
  fetchProfile,
  pdfFile,
  renameCv,
  renameRole,
  type Profile,
} from './profile.ts'
import { RoleModal } from './role-modal.tsx'
import { NotOnMyCvCard } from './not-on-my-cv-card.tsx'
import { RenameForm } from './rename-form.tsx'
import { RoleRow } from './role-row.tsx'

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; profile: Profile }

// One open modal at a time.
type ModalState =
  | { kind: 'role'; roleId: string }
  | { kind: 'preview-default'; roleId: string }
  | { kind: 'preview-cv'; cvId: string }
  | { kind: 'add-cv'; roleName: string | null }
  | { kind: 'add-role' }
  | { kind: 'rename-role'; roleId: string }
  | { kind: 'delete-role'; roleId: string }
  | { kind: 'rename-cv'; cvId: string }
  | { kind: 'delete-cv'; cvId: string }
  | null

/** The Profile screen: Target Roles and CVs, and the modals that act on them. */
export function ProfilePage() {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [modal, setModal] = useState<ModalState>(null)
  const closeModal = useCallback(() => setModal(null), [])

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

  /** After any change the API sends the whole Profile back; show it and close the modal. */
  const saved = (next: Profile) => {
    setLoad({ status: 'ready', profile: next })
    closeModal()
  }

  const openRole = modal?.kind === 'role' ? roleById(modal.roleId) : undefined
  const roleToRename = modal?.kind === 'rename-role' ? roleById(modal.roleId) : undefined
  const roleToDelete = modal?.kind === 'delete-role' ? roleById(modal.roleId) : undefined
  const cvToRename = modal?.kind === 'rename-cv' ? cvById(modal.cvId) : undefined
  const cvToDelete = modal?.kind === 'delete-cv' ? cvById(modal.cvId) : undefined

  // "Preview the default CV" and a CV's own Preview open the same bare PDF modal.
  const previewRole = modal?.kind === 'preview-default' ? roleById(modal.roleId) : undefined
  const previewCv = modal?.kind === 'preview-cv' ? cvById(modal.cvId) : undefined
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
          <Button variant="primary" size="sm" icon={<PlusIcon />} onClick={() => setModal({ kind: 'add-role' })}>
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
            onOpen={() => setModal({ kind: 'role', roleId: role.id })}
            onPreviewDefault={() => setModal({ kind: 'preview-default', roleId: role.id })}
            onAddCv={() => setModal({ kind: 'add-cv', roleName: role.name })}
            onRename={() => setModal({ kind: 'rename-role', roleId: role.id })}
            onDelete={() => setModal({ kind: 'delete-role', roleId: role.id })}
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
            onClick={() => setModal({ kind: 'add-cv', roleName: null })}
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
            onPreview={() => setModal({ kind: 'preview-cv', cvId: cv.id })}
            onRename={() => setModal({ kind: 'rename-cv', cvId: cv.id })}
            onDelete={() => setModal({ kind: 'delete-cv', cvId: cv.id })}
          />
        ))}
      </ListCard>

      <NotOnMyCvCard text={profile.notOnMyCv} onSaved={(next) => setLoad({ status: 'ready', profile: next })} />

      {openRole && (
        <RoleModal
          role={openRole}
          profile={profile}
          onProfile={(next) => setLoad({ status: 'ready', profile: next })}
          onAddCv={() => setModal({ kind: 'add-cv', roleName: openRole.name })}
          onClose={closeModal}
        />
      )}

      {bare?.version && (
        <Modal bare label={bare.label} onClose={closeModal}>
          <PdfPreview file={pdfFile(bare.version)} />
        </Modal>
      )}

      {roleToRename && (
        <Modal size="sm" title="Rename Target Role" onClose={closeModal}>
          <RenameForm
            label="Role name"
            hint="Its CVs and its default CV stay as they are."
            currentName={roleToRename.name}
            rename={(name) => renameRole(roleToRename.id, name)}
            failureMessage="The Target Role could not be renamed."
            onSaved={saved}
          />
        </Modal>
      )}

      {roleToDelete && (
        <Modal size="sm" label={`Delete ${roleToDelete.name}`} title="Delete this Target Role?" onClose={closeModal}>
          <ConfirmDeleteRole role={roleToDelete} onDeleted={saved} onCancel={closeModal} />
        </Modal>
      )}

      {cvToRename && (
        <Modal size="sm" title="Rename CV" onClose={closeModal}>
          <RenameForm
            label="CV name"
            hint="Its PDF and the roles it is for stay as they are."
            currentName={cvToRename.name}
            rename={(name) => renameCv(cvToRename.id, name)}
            failureMessage="The CV could not be renamed."
            onSaved={saved}
          />
        </Modal>
      )}

      {cvToDelete && (
        <Modal size="sm" label={`Delete ${cvToDelete.name}`} title="Delete this CV?" onClose={closeModal}>
          <ConfirmDeleteCv cv={cvToDelete} profile={profile} onDeleted={saved} onCancel={closeModal} />
        </Modal>
      )}

      {modal?.kind === 'add-role' && (
        <Modal size="sm" title="Add a Target Role" onClose={closeModal}>
          <AddRoleForm onSaved={saved} />
        </Modal>
      )}

      {modal?.kind === 'add-cv' && (
        <Modal title="Add a CV" onClose={closeModal}>
          <AddCvForm profile={profile} startRole={modal.roleName} onSaved={saved} />
        </Modal>
      )}
    </section>
  )
}
