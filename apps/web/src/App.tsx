import { useEffect, useState } from 'react'
import { FilterBar, initialFilters, jobPasses, type FilterState } from './filters.tsx'
import { deleteJob, fetchJobs, jobMeta, type Job } from './jobs.ts'
import { ManualJob } from './manual-job.tsx'
import { PostingText } from './posting.tsx'

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; jobs: Job[] }

export function App() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sortOpen, setSortOpen] = useState(false)
  const [manual, setManual] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchJobs()
      .then((jobs) => {
        if (!cancelled) setLoad({ status: 'ready', jobs })
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const jobs = load.status === 'ready' ? load.jobs : []
  const selected = jobs.find((job) => job.id === selectedId) ?? null
  const shown = jobs.filter((job) => jobPasses(job, filters))

  async function removeJob(id: string) {
    setDeletingId(id)
    setDeleteError(null)
    try {
      await deleteJob(id)
      setSelectedId((current) => (current === id ? null : current))
      setLoad((current) =>
        current.status === 'ready' ? { status: 'ready', jobs: current.jobs.filter((job) => job.id !== id) } : current,
      )
    } catch {
      setDeleteError('The Job could not be deleted.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="desk">
      <nav className="side" aria-label="Sections">
        <div className="brand">job-pilot</div>
        <button
          type="button"
          aria-current={!manual && !selected ? 'page' : undefined}
          onClick={() => {
            setManual(false)
            setSelectedId(null)
          }}
        >
          Jobs
        </button>
        <button type="button" aria-disabled="true">
          Profile
        </button>
        <button type="button" aria-disabled="true">
          Tracker
        </button>
      </nav>
      {manual ? (
        <ManualJob
          onBack={() => setManual(false)}
          onAdded={(job) => {
            setManual(false)
            setSelectedId(job.id)
            fetchJobs()
              .then((jobs) => setLoad({ status: 'ready', jobs }))
              .catch(() => setLoad({ status: 'error' }))
          }}
        />
      ) : selected ? (
        <JobPage
          job={selected}
          busy={deletingId === selected.id}
          error={deleteError}
          onBack={() => setSelectedId(null)}
          onDelete={() => void removeJob(selected.id)}
        />
      ) : (
        <section className="listpane has-filters">
          <FilterBar filters={filters} onChange={setFilters} />
          <div className="jobcol">
            <div className="listhead">
              <strong>{load.status === 'ready' ? `${shown.length} Jobs` : 'Jobs'}</strong>
              <div className="tools">
                <div className="sort">
                  <button
                    type="button"
                    aria-expanded={sortOpen}
                    onClick={() => setSortOpen((open) => !open)}
                  >
                    Sort
                  </button>
                  {sortOpen && (
                    <div className="sortmenu">
                      <button type="button" aria-current="true">
                        Posted date
                      </button>
                    </div>
                  )}
                </div>
                <button type="button" aria-disabled="true">
                  Refresh
                </button>
                <button className="addjob" type="button" onClick={() => setManual(true)}>
                  <PlusIcon />
                  Manual Job
                </button>
              </div>
            </div>
            <div className="rows">
              {load.status === 'loading' && <p className="empty">Loading Jobs…</p>}
              {load.status === 'error' && (
                <p className="empty" role="alert">
                  Jobs could not be loaded. Start the database and the API, then refresh.
                </p>
              )}
              {deleteError && (
                <p className="empty" role="alert">
                  {deleteError}
                </p>
              )}
              {load.status === 'ready' && jobs.length === 0 && <p className="empty">No Jobs yet.</p>}
              {load.status === 'ready' && jobs.length > 0 && shown.length === 0 && (
                <p className="empty">No Jobs pass these Filters.</p>
              )}
              {load.status === 'ready' &&
                shown.map((job) => (
                  <div key={job.id} className="row">
                    <button className="rowmain" type="button" onClick={() => setSelectedId(job.id)}>
                      <h2>{job.title}</h2>
                      <p className="meta">{jobMeta(job)}</p>
                    </button>
                    <button
                      className="iconbtn rowdelete"
                      type="button"
                      aria-label={`Delete ${job.title} at ${job.company}`}
                      disabled={deletingId === job.id}
                      onClick={() => void removeJob(job.id)}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

function JobPage({
  job,
  busy,
  error,
  onBack,
  onDelete,
}: {
  job: Job
  busy: boolean
  error: string | null
  onBack: () => void
  onDelete: () => void
}) {
  return (
    <section className="detailpane span-rest jobpage jobdetail">
      <div className="jobbody">
        <div className="jobtop">
          <button className="mini" type="button" onClick={onBack}>
            ← Jobs
          </button>
          <button
            className="iconbtn"
            type="button"
            aria-label={`Delete ${job.title} at ${job.company}`}
            disabled={busy}
            onClick={onDelete}
          >
            <TrashIcon />
          </button>
        </div>
        <h2>{job.title}</h2>
        <p className="meta">{jobMeta(job)}</p>
        {error && (
          <p className="note" role="alert">
            {error}
          </p>
        )}
        <PostingText text={job.description} />
        <a href={job.url}>
          View {job.title} at {job.company}
        </a>
      </div>
    </section>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M9 3h6a1 1 0 0 1 1 1v1h4v2H4V5h4V4a1 1 0 0 1 1-1Zm-3 6h12l-1 12a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 9Zm3 2v8h2v-8H9Zm4 0v8h2v-8h-2Z"
      />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z" />
    </svg>
  )
}
