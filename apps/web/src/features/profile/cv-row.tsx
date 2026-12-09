import { Button } from '../../shared/components/button/button.tsx'
import { IconButton } from '../../shared/components/icon-button/icon-button.tsx'
import { ListRow } from '../../shared/components/list-row/list-row.tsx'
import { PencilIcon } from '../../shared/icons/pencil-icon.tsx'
import { TrashIcon } from '../../shared/icons/trash-icon.tsx'
import { currentVersionOf, type Cv } from './profile.ts'

/** One CV in the list: its name, the roles it is for (quiet gray), and Preview, rename and delete. */
export function CvRow({
  cv,
  roleNames,
  onPreview,
  onRename,
  onDelete,
}: {
  cv: Cv
  roleNames: string[]
  onPreview: () => void
  onRename: () => void
  onDelete: () => void
}) {
  const version = currentVersionOf(cv)
  const roles = roleNames.length > 0 ? roleNames.join(', ') : 'No role yet'
  return (
    <ListRow
      title={cv.name}
      meta={version ? `${roles} · saved ${version.savedAt}` : roles}
      quietMeta
      actions={
        <>
          <Button size="sm" onClick={onPreview}>
            Preview
          </Button>
          <IconButton icon={<PencilIcon />} label={`Rename the CV ${cv.name}`} onClick={onRename} />
          <IconButton tone="danger" icon={<TrashIcon />} label={`Delete the CV ${cv.name}`} onClick={onDelete} />
        </>
      }
    />
  )
}
