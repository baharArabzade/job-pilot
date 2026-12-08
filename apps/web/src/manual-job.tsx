import { useState } from 'react'
import { readJobLink, saveManualJob, type Job, type JobDraft } from './jobs.ts'
import { PostingText } from './posting.tsx'

type Phase =
  | { kind: 'link'; message: string | null }
  | { kind: 'paste'; message: string; draft: JobDraft }
  | { kind: 'preview'; draft: JobDraft }

export function ManualJob({ onBack, onAdded }: { onBack: () => void; onAdded: (job: Job) => void }) {
  const [link, setLink] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'link', message: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function readLink() {
    const url = link.trim()
    if (!url) {
      setPhase({ kind: 'link', message: 'Add a link first, or paste the posting text.' })
      return
    }
    setBusy(true)
    setError(null)
    try {
      const outcome = await readJobLink(url)
      if (outcome.outcome === 'need-paste') {
        setPhase({
          kind: 'paste',
          message: outcome.message,
          draft: { title: '', company: '', location: null, url, description: '', postedAt: null },
        })
      } else {
        setPhase({ kind: 'preview', draft: outcome.draft })
      }
    } catch {
      setError('That link could not be read. Paste the posting text instead.')
      setPhase({
        kind: 'paste',
        message: 'That link could not be read. Paste the posting text instead.',
        draft: { title: '', company: '', location: null, url, description: '', postedAt: null },
      })
    } finally {
      setBusy(false)
    }
  }

  async function add(draft: JobDraft) {
    if (!draft.title.trim() || !draft.company.trim() || !draft.description.trim()) {
      setError('Add a title, a company, and the posting text.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      onAdded(await saveManualJob(draft))
    } catch {
      setError('The Job could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="detailpane span-rest jobpage">
      <div className="jobbody">
        <button className="mini" type="button" onClick={onBack}>
          ← Jobs
        </button>
        <h2>Add a Manual Job</h2>
        <p className="note">
          Paste a link. A LinkedIn job link is read for you. If a page cannot be read, paste the text.
        </p>
        <label className="field">
          <span>Link to the posting</span>
          <input
            type="url"
            placeholder="https://"
            value={link}
            onChange={(event) => setLink(event.target.value)}
          />
        </label>
        <div className="row-actions">
          <button className="btn" type="button" disabled={busy} onClick={() => void readLink()}>
            Read link
          </button>
          <button
            className="btn ghost"
            type="button"
            onClick={() =>
              setPhase({
                kind: 'paste',
                message: 'Paste the posting text. Title and company are needed because this text is not read by a model yet.',
                draft: {
                  title: '',
                  company: '',
                  location: null,
                  url: link.trim(),
                  description: '',
                  postedAt: null,
                },
              })
            }
          >
            Paste the text instead
          </button>
        </div>
        {phase.kind === 'link' && phase.message && <p className="banner">{phase.message}</p>}
        {error && (
          <p className="banner" role="alert">
            {error}
          </p>
        )}
        {phase.kind === 'paste' && (
          <DraftForm
            banner={phase.message}
            draft={phase.draft}
            busy={busy}
            onChange={(draft) => setPhase({ kind: 'paste', message: phase.message, draft })}
            onAdd={() => void add(phase.draft)}
          />
        )}
        {phase.kind === 'preview' && (
          <DraftForm
            banner="Nothing is saved until you add it. Check the title and company first."
            draft={phase.draft}
            busy={busy}
            formatted
            onChange={(draft) => setPhase({ kind: 'preview', draft })}
            onAdd={() => void add(phase.draft)}
          />
        )}
      </div>
    </section>
  )
}

function DraftForm({
  banner,
  draft,
  busy,
  formatted = false,
  onChange,
  onAdd,
}: {
  banner: string
  draft: JobDraft
  busy: boolean
  formatted?: boolean
  onChange: (draft: JobDraft) => void
  onAdd: () => void
}) {
  return (
    <>
      <p className="banner">{banner}</p>
      <label className="field">
        <span>Title</span>
        <input value={draft.title} onChange={(event) => onChange({ ...draft, title: event.target.value })} />
      </label>
      <label className="field">
        <span>Company</span>
        <input value={draft.company} onChange={(event) => onChange({ ...draft, company: event.target.value })} />
      </label>
      <label className="field">
        <span>Location</span>
        <input
          value={draft.location ?? ''}
          onChange={(event) => onChange({ ...draft, location: event.target.value || null })}
        />
      </label>
      {formatted ? (
        <div className="field">
          <span>Posting text</span>
          <PostingText text={draft.description} />
        </div>
      ) : (
        <label className="field">
          <span>Posting text</span>
          <textarea
            value={draft.description}
            onChange={(event) => onChange({ ...draft, description: event.target.value })}
          />
        </label>
      )}
      <button className="btn" type="button" disabled={busy} onClick={onAdd}>
        Add the Job
      </button>
    </>
  )
}
