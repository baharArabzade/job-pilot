import { useState } from 'react'
import { Button } from '../../shared/components/button/button.tsx'
import { Hint } from '../../shared/components/hint/hint.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { ListCard } from '../../shared/components/list-card/list-card.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { TextAreaField } from '../../shared/components/text-field/text-field.tsx'
import { useAction } from '../../shared/hooks/use-action.ts'
import { MAX_NOT_ON_MY_CV_CHARS, saveNotOnMyCv, type Profile } from './profile.ts'

const format = (count: number) => count.toLocaleString('en')

/**
 * The shared "Not on my CV" box: facts the CVs leave out (volunteering, languages, projects).
 * It is one text for the whole Profile, saved on its own with the Save button; saving or adding
 * a CV never changes it. `text` is the saved text the box starts with; the typing is kept here until Save.
 */
export function NotOnMyCvCard({ text, onSaved }: { text: string; onSaved: (profile: Profile) => void }) {
  // `text` is only where the box starts; after that this card knows what it last saved.
  const [saved, setSaved] = useState(text)
  const [draft, setDraft] = useState(text)
  const [justSaved, setJustSaved] = useState(false)
  const { busy, error, run } = useAction()

  const length = draft.trim().length
  const tooLong = length > MAX_NOT_ON_MY_CV_CHARS
  const changed = draft.trim() !== saved.trim()

  async function save() {
    const next = await run(() => saveNotOnMyCv(draft), 'The text could not be saved.')
    if (!next) return
    setSaved(next.notOnMyCv)
    setDraft(next.notOnMyCv)
    setJustSaved(true)
    onSaved(next)
  }

  return (
    <ListCard title="Not on my CV">
      <Stack gap="md" className="notes-form">
        <Hint>
          Anything your CVs leave out: volunteering, languages, projects. It is used together with your CVs, and saving
          a CV never changes it.
        </Hint>
        <TextAreaField
          label="Not on my CV text"
          hideLabel
          rows={6}
          placeholder="e.g. Volunteer mentor at a coding school. Speaks Persian, English and some Dutch."
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            setJustSaved(false)
          }}
        />
        {tooLong && (
          <Hint tone="error">That is too long. The limit is {format(MAX_NOT_ON_MY_CV_CHARS)} characters.</Hint>
        )}
        <InlineError message={error} />
        <Inline justify="between">
          <Inline gap="md">
            <Hint>
              {format(length)} / {format(MAX_NOT_ON_MY_CV_CHARS)}
            </Hint>
            {changed && <Hint>Unsaved changes</Hint>}
            {!changed && justSaved && <Hint>Saved</Hint>}
          </Inline>
          <Button variant="primary" loading={busy} disabled={!changed || tooLong} onClick={() => void save()}>
            Save text
          </Button>
        </Inline>
      </Stack>
    </ListCard>
  )
}
