import { useEffect, useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router'
import { initialFilters, type FilterState } from './filters.tsx'
import { JobList } from './job-list.tsx'
import { deleteJob, fetchJobs, type JobsLoad } from './jobs.ts'
import { ManualJob } from './manual-job.tsx'
// PROTOTYPE (issue #39): the Job Page with a Job Chat, three variants. Never merge to main.
import { PrototypeJobPage } from './prototype-job-chat/prototype-job-page.tsx'

/**
 * Everything under /jobs: the list, /jobs/new, and /jobs/:jobId.
 * The Jobs are loaded here, once, because the list and a single Job share them.
 */
export function JobsRoutes() {
  const [load, setLoad] = useState<JobsLoad>({ status: 'loading' })
  const [filters, setFilters] = useState<FilterState>(initialFilters)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const navigate = useNavigate()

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

  /** Returns true when the Job was deleted. */
  async function removeJob(id: string): Promise<boolean> {
    setDeletingId(id)
    setDeleteError(null)
    try {
      await deleteJob(id)
      setLoad((current) =>
        current.status === 'ready' ? { status: 'ready', jobs: current.jobs.filter((job) => job.id !== id) } : current,
      )
      return true
    } catch {
      setDeleteError('The Job could not be deleted.')
      return false
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Routes>
      <Route
        index
        element={
          <JobList
            load={load}
            filters={filters}
            onFilters={setFilters}
            deletingId={deletingId}
            deleteError={deleteError}
            onDelete={(id) => void removeJob(id)}
            onAddManual={() => navigate('/jobs/new')}
          />
        }
      />
      <Route
        path="new"
        element={
          <ManualJob
            onBack={() => navigate('/jobs')}
            onAdded={(job) => {
              fetchJobs()
                .then((next) => setLoad({ status: 'ready', jobs: next }))
                .catch(() => setLoad({ status: 'error' }))
              navigate(`/jobs/${encodeURIComponent(job.id)}`)
            }}
          />
        }
      />
      <Route
        path=":jobId"
        element={
          <JobRoute
            load={load}
            deletingId={deletingId}
            error={deleteError}
            onBack={() => navigate('/jobs')}
            onDelete={async (id) => {
              if (await removeJob(id)) navigate('/jobs')
            }}
          />
        }
      />
    </Routes>
  )
}

/** Finds the Job named in the address. A Job just added may be missing until the list reloads. */
function JobRoute({
  load,
  deletingId,
  error,
  onBack,
  onDelete,
}: {
  load: JobsLoad
  deletingId: string | null
  error: string | null
  onBack: () => void
  onDelete: (id: string) => Promise<void>
}) {
  const { jobId } = useParams()
  const job = load.status === 'ready' ? load.jobs.find((candidate) => candidate.id === jobId) : undefined

  if (load.status === 'loading') {
    return (
      <section className="listpane">
        <p className="empty">Loading the Job…</p>
      </section>
    )
  }
  if (load.status === 'error' || !job) {
    return (
      <section className="listpane">
        <p className="empty" role="alert">
          {load.status === 'error' ? 'Jobs could not be loaded.' : 'That Job was not found.'}{' '}
          <Link to="/jobs">Back to Jobs</Link>
        </p>
      </section>
    )
  }
  return (
    <PrototypeJobPage
      key={job.id}
      job={job}
      busy={deletingId === job.id}
      error={error}
      onBack={onBack}
      onDelete={() => void onDelete(job.id)}
    />
  )
}
