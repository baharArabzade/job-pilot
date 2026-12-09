import { Button } from '../../shared/components/button/button.tsx'
import { IconButton } from '../../shared/components/icon-button/icon-button.tsx'
import { ListRow } from '../../shared/components/list-row/list-row.tsx'
import { PlusIcon } from '../../shared/icons/plus-icon.tsx'
import { TrashIcon } from '../../shared/icons/trash-icon.tsx'
import { cvCountLabel, type TargetRole } from './profile.ts'

/** One Target Role in the list. Clicking the name opens the role popup; the buttons are shortcuts. */
export function RoleRow({
  role,
  onOpen,
  onPreviewDefault,
  onAddCv,
  onDelete,
}: {
  role: TargetRole
  onOpen: () => void
  onPreviewDefault: () => void
  onAddCv: () => void
  onDelete: () => void
}) {
  return (
    <ListRow
      title={role.name}
      meta={cvCountLabel(role.cvIds.length)}
      quietMeta
      onOpen={onOpen}
      actions={
        <>
          {role.defaultCvId && (
            <Button size="sm" onClick={onPreviewDefault}>
              Preview the default CV
            </Button>
          )}
          <Button size="sm" icon={<PlusIcon />} onClick={onAddCv}>
            Add CV
          </Button>
          <IconButton tone="danger" icon={<TrashIcon />} label={`Delete the Target Role ${role.name}`} onClick={onDelete} />
        </>
      }
    />
  )
}
