import { useEffect, useMemo, useState } from 'react'
import { useAction } from '../../shared/hooks/use-action.ts'
import { Button } from '../../shared/components/button/button.tsx'
import { Checkbox } from '../../shared/components/checkbox/checkbox.tsx'
import { FieldGroup } from '../../shared/components/field-group/field-group.tsx'
import { Hint } from '../../shared/components/hint/hint.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../shared/components/inline/inline.tsx'
import { FileUpload } from '../../shared/components/file-upload/file-upload.tsx'
import { PdfPreview } from '../../shared/components/pdf-preview/pdf-preview.tsx'
import { Stack } from '../../shared/components/stack/stack.tsx'
import { TextField } from '../../shared/components/text-field/text-field.tsx'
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
  const { busy, error, run } = useAction()

  // Only roles that are saved (from the API) or that you typed in this form. Nothing is built in.
  const roleOptions = useMemo(
    () => [...profile.targetRoles.map((role) => role.name), ...typedRoles],
    [profile, typedRoles],
  )
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => (previewUrl ? URL.revokeObjectURL(previewUrl) : undefined), [previewUrl])

  function choose(next: File | null) {
    setFile(next)
    // The name starts as the file's name. Typed text is never overwritten.
    if (next) setName((typed) => (typed.trim() ? typed : nameFromFile(next.name)))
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
    <Stack
      as="form"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <TextField label="CV name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Frontend CV" />

      <FileUpload
        label="CV PDF file"
        accept="application/pdf,.pdf"
        fileKind="PDF"
        maxBytes={MAX_PDF_BYTES}
        file={file}
        onChange={choose}
      />
      {file && previewUrl && <PdfPreview file={{ name: file.name, url: previewUrl }} />}

      <FieldGroup legend="Target Roles this CV is for">
        {roleOptions.map((roleName) => (
          <Checkbox
            key={roleName}
            checked={chosen.includes(roleName)}
            onChange={(checked) =>
              setChosen((now) => (checked ? [...now, roleName] : now.filter((r) => r !== roleName)))
            }
          >
            {roleName}
          </Checkbox>
        ))}
        {roleOptions.length === 0 && <Hint>You have no Target Roles yet. Type the first one below.</Hint>}
        <Inline align="end">
          <TextField
            label="Another role"
            hideLabel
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
          <Button onClick={addTypedRole}>Add role</Button>
        </Inline>
      </FieldGroup>

      <InlineError message={error} />
      <Inline justify="end">
        <Button type="submit" variant="primary" loading={busy} disabled={!file || !name.trim()}>
          Save CV
        </Button>
      </Inline>
    </Stack>
  )
}
