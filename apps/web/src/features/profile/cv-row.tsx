import { Button } from '../../shared/components/button/button.tsx'
import { ListRow } from '../../shared/components/list-row/list-row.tsx'
import { currentVersionOf, type Cv } from './profile.ts'

/** One CV in the list: its name, the roles it is for (quiet gray), and a Preview button. */
export function CvRow({ cv, roleNames, onPreview }: { cv: Cv; roleNames: string[]; onPreview: () => void }) {
  const version = currentVersionOf(cv)
  const roles = roleNames.length > 0 ? roleNames.join(', ') : 'No role yet'
  return (
    <ListRow
      title={cv.name}
      meta={version ? `${roles} · saved ${version.savedAt}` : roles}
      quietMeta
      actions={
        <Button size="sm" onClick={onPreview}>
          Preview
        </Button>
      }
    />
  )
}
