// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// The CV tab: which CV Version goes with this Job. Pick one of your CVs, or upload a PDF right here,
// as a new version of a CV you have or as a new CV. Uploads stay in memory; the real Profile is untouched.

import { useEffect, useState } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { SelectionCard } from '../../../shared/components/selection-card/selection-card.tsx'
import { FileIcon } from '../../../shared/icons/file-icon.tsx'
import { FileUpload } from '../../../shared/components/file-upload/file-upload.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { ListCard } from '../../../shared/components/list-card/list-card.tsx'
import { ListRow } from '../../../shared/components/list-row/list-row.tsx'
import { PdfPreview } from '../../../shared/components/pdf-preview/pdf-preview.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { TextField } from '../../../shared/components/text-field/text-field.tsx'
import { MAX_PDF_BYTES, nameFromFile, pdfUrl } from '../../profile/profile.ts'
import type { Job } from '../jobs.ts'
import type { ChatProps } from './chat-parts.tsx'
import { optionPdf, uploadedOption, type AppliedRecord, type CvOption } from './fake-model.ts'

const NEW_CV = '__new__'

function UploadPanel({
  job,
  options,
  startCv,
  onDone,
  onCancel,
}: {
  job: Job
  options: CvOption[]
  startCv: string
  onDone: (option: CvOption) => void
  onCancel: () => void
}) {
  const cvNames = [...new Set(options.map((o) => o.cvName))]
  const [file, setFile] = useState<File | null>(null)
  const [target, setTarget] = useState(cvNames.includes(startCv) ? startCv : (cvNames[0] ?? NEW_CV))
  const [newName, setNewName] = useState('')
  const [note, setNote] = useState(`Tweaked for ${job.company}`)

  const isNew = target === NEW_CV
  const name = isNew ? newName.trim() || (file ? nameFromFile(file.name) : '') : target
  const version = isNew ? 1 : options.filter((o) => o.cvName === target).length + 1

  return (
    <div className="pjc-section">
      <Stack gap="lg">
        <Stack gap="xs">
          <Text variant="title">Upload a CV</Text>
          <Text variant="label" tone="muted">
            Tweaked your CV for this Job? Upload the PDF here. It is saved to your Profile and used for this Job.
          </Text>
        </Stack>
        <FileUpload label="CV PDF file" file={file} onChange={setFile} accept="application/pdf,.pdf" maxBytes={MAX_PDF_BYTES} fileKind="PDF" />
        <div className="pjc-picker">
          <Text as="label" variant="label" tone="muted" htmlFor="pjc-upload-target">
            Save it as
          </Text>
          <select id="pjc-upload-target" className="ds-textbox" value={target} onChange={(e) => setTarget(e.target.value)}>
            {cvNames.map((cvName) => (
              <option key={cvName} value={cvName}>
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
        <Inline gap="sm">
          <Button
            variant="primary"
            disabled={!file || !name}
            onClick={() => file && onDone(uploadedOption(file, name, version, note.trim()))}
          >
            Upload and use for this Job
          </Button>
          <Button variant="decline" onClick={onCancel}>
            Cancel
          </Button>
        </Inline>
        {file && name && (
          <Text variant="caption" tone="muted">
            Will be saved as {name} · v{version}. (Prototype: kept in memory only, your real Profile is not changed.)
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
  applied: AppliedRecord | null
  onUpload: (option: CvOption) => void
}) {
  const { options } = chat
  const chosenId = chat.chat.cvVersionId
  const confirmed = chat.chat.cvConfirmed
  const chosen = options.find((o) => o.versionId === chosenId)
  const [shown, setShown] = useState<string | null>(chosenId)
  const [uploading, setUploading] = useState(false)
  useEffect(() => {
    if (!shown && chosenId) setShown(chosenId)
  }, [chosenId, shown])
  const preview = options.find((o) => o.versionId === shown) ?? chosen

  const use = (versionId: string) => {
    if (versionId !== chosenId) chat.onChooseCv(versionId)
    chat.onConfirmCv(true)
  }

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
          startCv={chosen?.cvName ?? ''}
          onCancel={() => setUploading(false)}
          onDone={(option) => {
            onUpload(option)
            use(option.versionId)
            setShown(option.versionId)
            setUploading(false)
          }}
        />
      ) : (
        <div className="pjc-cvtab">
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
          <div className="pjc-section pjc-cvtab__preview">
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
                    <Button variant="primary" disabled={Boolean(applied)} onClick={() => use(preview.versionId)}>
                      Use this CV
                    </Button>
                  )}
                </Inline>
                <div className="pjc-cv__pdf">
                  <PdfPreview file={optionPdf(preview, (id) => pdfUrl(id))} />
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
