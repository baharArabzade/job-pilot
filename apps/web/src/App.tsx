import { useEffect, useState } from 'react'
import { FilterBar, initialFilters, jobPasses, type FilterState } from './filters.tsx'
import { fetchJobs, jobMeta, type Job } from './jobs.ts'

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; jobs: Job[] }

export function App() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sortOpen, setSortOpen] = useState(false)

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

  return (
    <div className="desk">
      <nav className="side" aria-label="Sections">
        <div className="brand">job-pilot</div>
        <button type="button" aria-current="page" onClick={() => setSelectedId(null)}>
          Jobs
        </button>
        <button type="button" aria-disabled="true">
          Profile
        </button>
        <button type="button" aria-disabled="true">
          Tracker
        </button>
      </nav>
      {selected ? (
        <JobPage job={selected} onBack={() => setSelectedId(null)} />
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
                <button type="button" aria-disabled="true">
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
              {load.status === 'ready' && jobs.length === 0 && <p className="empty">No Jobs yet.</p>}
              {load.status === 'ready' && jobs.length > 0 && shown.length === 0 && (
                <p className="empty">No Jobs pass these Filters.</p>
              )}
              {load.status === 'ready' &&
                shown.map((job) => (
                  <button key={job.id} className="row" type="button" onClick={() => setSelectedId(job.id)}>
                    <h2>{job.title}</h2>
                    <p className="meta">{jobMeta(job)}</p>
                  </button>
                ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

function JobPage({ job, onBack }: { job: Job; onBack: () => void }) {
  return (
    <section className="detailpane span-rest jobpage">
      <div className="jobbody">
        <button className="mini" type="button" onClick={onBack}>
          ← Jobs
        </button>
        <h2>{job.title}</h2>
        <p className="meta">{jobMeta(job)}</p>
        <p className="posting">{job.description}</p>
        <a href={job.url}>View {job.title} at {job.company}</a>
      </div>
    </section>
  )
}
