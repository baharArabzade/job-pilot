import { useEffect, useMemo, useState } from 'react'
import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { PdfDropZone } from '../../shared/components/pdf-drop-zone/pdf-drop-zone.tsx'
import { PdfPreview } from '../../shared/components/pdf-preview/pdf-preview.tsx'
import { MAX_PDF_BYTES, nameFromFile, saveCv, type Profile } from './profile.ts'

export function AddCvForm({
  profile,
  startRole,
  onSaved,
}: {
  profile: Profile
  /** The role whose "+ Add CV" opened this form: it starts ticked. */
  startRole: string | null
  onSaved: (profile: Profile) => void
}) {
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [chosen, setChosen] = useState<string[]>(startRole ? [startRole] : [])
  const [typedRoles, setTypedRoles] = useState<string[]>([])
  const [newRole, setNewRole] = useState('')
  const [fileError, setFileError] = useState<string | null>(null)
  const { busy, error, run } = useAction()

  // Only roles that are saved (from the API) or that you typed in this form. Nothing is built in.
  const roleOptions = useMemo(
    () => [...profile.targetRoles.map((role) => role.name), ...typedRoles],
    [profile, typedRoles],
  )
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => (previewUrl ? URL.revokeObjectURL(previewUrl) : undefined), [previewUrl])

  function choose(next: File) {
    if (next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) {
      setFile(null)
      setFileError(`"${next.name}" is not a PDF. Only PDF files are accepted.`)
    } else if (next.size > MAX_PDF_BYTES) {
      setFile(null)
      setFileError(`"${next.name}" is too big. The limit is 5 MB.`)
    } else {
      setFile(next)
      setFileError(null)
      // The name starts as the file's name. Typed text is never overwritten.
      setName((typed) => (typed.trim() ? typed : nameFromFile(next.name)))
    }
  }

  function addTypedRole() {
    const roleName = newRole.trim()
    if (!roleName) return
    const known = roleOptions.find((option) => option.toLowerCase() === roleName.toLowerCase())
    if (!known) setTypedRoles((now) => [...now, roleName])
    const pick = known ?? roleName
    setChosen((now) => (now.includes(pick) ? now : [...now, pick]))
    setNewRole('')
  }

  async function save() {
    if (!file) return
    const next = await run(() => saveCv({ name: name.trim(), roles: chosen, file }), 'The CV could not be saved.')
    if (next) onSaved(next)
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label className="field">
        <span>CV name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Frontend CV" />
      </label>

      {file && previewUrl ? (
        <div className="picked">
          <p className="note">
            {file.name}{' '}
            <Button variant="link" onClick={() => setFile(null)}>
              Choose another
            </Button>
          </p>
          <PdfPreview file={{ name: file.name, url: previewUrl }} download={false} />
        </div>
      ) : (
        <PdfDropZone onFile={choose} />
      )}

      <fieldset className="roles">
        <legend>Target Roles this CV is for</legend>
        {roleOptions.map((roleName) => (
          <label key={roleName} className="check">
            <input
              type="checkbox"
              checked={chosen.includes(roleName)}
              onChange={(event) =>
                setChosen((now) => (event.target.checked ? [...now, roleName] : now.filter((r) => r !== roleName)))
              }
            />
            {roleName}
          </label>
        ))}
        {roleOptions.length === 0 && <p className="note">You have no Target Roles yet. Type the first one below.</p>}
        <div className="addrole">
          <input
            aria-label="Another role"
            placeholder={roleOptions.length === 0 ? 'e.g. Frontend Engineer' : 'Another role'}
            value={newRole}
            onChange={(event) => setNewRole(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addTypedRole()
              }
            }}
          />
          <Button size="sm" onClick={addTypedRole}>
            Add role
          </Button>
        </div>
      </fieldset>

      <InlineError message={fileError ?? error} />
      <div className="row-actions">
        <Button type="submit" variant="primary" loading={busy} disabled={!file || !name.trim()}>
          Save CV
        </Button>
      </div>
    </form>
  )
}
