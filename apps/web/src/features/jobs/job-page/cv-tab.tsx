// The CV tab: which CV Version goes with this Job. Pick one of your CVs, or upload a PDF right here,
// as a new version of a CV you have or as a new CV. Uploads are saved to the Profile.

import { useEffect, useState } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { FileUpload } from '../../../shared/components/file-upload/file-upload.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { InlineError } from '../../../shared/components/inline-error/inline-error.tsx'
import { ListCard } from '../../../shared/components/list-card/list-card.tsx'
import { ListRow } from '../../../shared/components/list-row/list-row.tsx'
import { PdfPreview } from '../../../shared/components/pdf-preview/pdf-preview.tsx'
import { SelectionCard } from '../../../shared/components/selection-card/selection-card.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { TextField } from '../../../shared/components/text-field/text-field.tsx'
import { FileIcon } from '../../../shared/icons/file-icon.tsx'
import { MAX_PDF_BYTES, nameFromFile, pdfFile } from '../../profile/profile.ts'
import type { Job } from '../jobs.ts'
import type { ChatProps } from './chat-parts.tsx'
import type { CvOption } from './job-chat.ts'

const NEW_CV = '__new__'

/** What the upload panel asks the page to save. `cvId` null means a new CV named `name`. */
export type CvUpload = { file: File; cvId: string | null; name: string; note: string }

function UploadPanel({
  job,
  options,
  startCvId,
  onUpload,
  onDone,
  onCancel,
}: {
  job: Job
  options: CvOption[]
  startCvId: string
  /** Saves it; resolves to the new version's id, or throws with a message to show. */
  onUpload: (upload: CvUpload) => Promise<string>
  onDone: (versionId: string) => void
  onCancel: () => void
}) {
  const cvs = [...new Map(options.map((o) => [o.cvId, o.cvName])).entries()]
  const [file, setFile] = useState<File | null>(null)
  const [target, setTarget] = useState(cvs.some(([id]) => id === startCvId) ? startCvId : (cvs[0]?.[0] ?? NEW_CV))
  const [newName, setNewName] = useState('')
  const [note, setNote] = useState(`Tweaked for ${job.company}`)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isNew = target === NEW_CV
  const targetName = cvs.find(([id]) => id === target)?.[1] ?? ''
  const name = isNew ? newName.trim() || (file ? nameFromFile(file.name) : '') : targetName
  const version = isNew ? 1 : options.filter((o) => o.cvId === target).length + 1

  const upload = async () => {
    if (!file || !name) return
    setSaving(true)
    setError(null)
    try {
      onDone(await onUpload({ file, cvId: isNew ? null : target, name, note: note.trim() }))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The CV could not be saved.')
      setSaving(false)
    }
  }

  return (
    <div className="jp-section">
      <Stack gap="lg">
        <Stack gap="xs">
          <Text variant="title">Upload a CV</Text>
          <Text variant="label" tone="muted">
            Tweaked your CV for this Job? Upload the PDF here. It is saved to your Profile and used for this Job.
          </Text>
        </Stack>
        <FileUpload
          label="CV PDF file"
          file={file}
          onChange={setFile}
          accept="application/pdf,.pdf"
          maxBytes={MAX_PDF_BYTES}
          fileKind="PDF"
        />
        <div className="jp-picker">
          <Text as="label" variant="label" tone="muted" htmlFor="jp-upload-target">
            Save it as
          </Text>
          <select id="jp-upload-target" className="ds-textbox" value={target} onChange={(e) => setTarget(e.target.value)}>
            {cvs.map(([id, cvName]) => (
              <option key={id} value={id}>
                A new version of “{cvName}”
              </option>
            ))}
            <option value={NEW_CV}>A new CV</option>
          </select>
        </div>
        {isNew && (
          <TextField
            label="Name of the new CV"
            value={newName}
            placeholder={file ? nameFromFile(file.name) : 'For example "Fintech CV"'}
            onChange={(e) => setNewName(e.target.value)}
          />
        )}
        <TextField label="What changed? (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <InlineError message={error} />
        <Inline gap="sm">
          <Button variant="primary" disabled={!file || !name} loading={saving} onClick={() => void upload()}>
            Upload and use for this Job
          </Button>
          <Button variant="decline" onClick={onCancel}>
            Cancel
          </Button>
        </Inline>
        {file && name && (
          <Text variant="caption" tone="muted">
            Will be saved as {name} · v{version}.
          </Text>
        )}
      </Stack>
    </div>
  )
}

export function CvTab({
  job,
  chat,
  applied,
  onUpload,
}: {
  job: Job
  chat: ChatProps
  applied: boolean
  onUpload: (upload: CvUpload) => Promise<string>
}) {
  const { options } = chat
  const chosenId = chat.cvVersionId
  const confirmed = chat.chat.cvConfirmed
  const chosen = options.find((o) => o.versionId === chosenId)
  const [shown, setShown] = useState<string | null>(chosenId)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    if (!shown && chosenId) setShown(chosenId)
  }, [chosenId, shown])
  const preview = options.find((o) => o.versionId === shown) ?? chosen

  return (
    <Stack gap="lg">
      {confirmed && chosen ? (
        <SelectionCard
          state="chosen"
          icon={<FileIcon />}
          label="CV for this Job"
          title={chosen.short}
          description={`${chosen.note ? `${chosen.note}. ` : ''}This is the one you'll send.`}
        />
      ) : (
        <SelectionCard
          state="empty"
          icon={<FileIcon />}
          label="CV for this Job"
          title="No CV chosen yet"
          description="Pick one of your CVs below, or upload a version tweaked for this Job."
        />
      )}

      {uploading ? (
        <UploadPanel
          job={job}
          options={options}
          startCvId={chosen?.cvId ?? ''}
          onUpload={onUpload}
          onCancel={() => setUploading(false)}
          onDone={(versionId) => {
            setShown(versionId)
            setUploading(false)
          }}
        />
      ) : (
        <div className="jp-cvtab">
          <ListCard
            title="Your CVs"
            actions={
              <Button size="sm" onClick={() => setUploading(true)}>
                Upload a CV
              </Button>
            }
          >
            {options.map((option) => (
              <ListRow
                key={option.versionId}
                title={option.short}
                meta={[
                  option.versionId === chosenId && confirmed ? 'Chosen for this Job' : null,
                  option.note || null,
                  option.savedAt,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                selected={option.versionId === preview?.versionId}
                onOpen={() => setShown(option.versionId)}
              />
            ))}
          </ListCard>
          <div className="jp-section jp-cvtab__preview">
            {preview ? (
              <Stack gap="md">
                <Inline justify="between">
                  <Stack gap="xs">
                    <Text variant="title">{preview.short}</Text>
                    <Text variant="caption" tone="muted">
                      {preview.fileName}
                    </Text>
                  </Stack>
                  {preview.versionId === chosenId && confirmed ? (
                    <Text variant="label" tone="muted">
                      Chosen for this Job
                    </Text>
                  ) : (
                    <Button variant="primary" disabled={applied} onClick={() => chat.onConfirmCv(preview.versionId)}>
                      Use this CV
                    </Button>
                  )}
                </Inline>
                <div className="jp-cv__pdf">
                  <PdfPreview file={pdfFile({ id: preview.versionId, fileName: preview.fileName })} />
                </div>
              </Stack>
            ) : (
              <Text tone="muted">No CVs yet. Upload one.</Text>
            )}
          </div>
        </div>
      )}
    </Stack>
  )
}
