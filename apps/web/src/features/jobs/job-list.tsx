import { useState } from 'react'
import { Button } from '../../shared/components/button/button.tsx'
import { EmptyState } from '../../shared/components/empty-state/empty-state.tsx'
import { IconButton } from '../../shared/components/icon-button/icon-button.tsx'
import { PlusIcon } from '../../shared/icons/plus-icon.tsx'
import { TrashIcon } from '../../shared/icons/trash-icon.tsx'
import { ListCard } from '../../shared/components/list-card/list-card.tsx'
import { ListRow } from '../../shared/components/list-row/list-row.tsx'
import { MenuItem } from '../../shared/components/menu-item/menu-item.tsx'
import { FilterBar, jobPasses, type FilterState } from './filters.tsx'
import { jobMeta, type JobsLoad } from './jobs.ts'

/** The Jobs list: Filters on top, then the Jobs that pass them. */
export function JobList({
  load,
  filters,
  onFilters,
  deletingId,
  deleteError,
  onDelete,
  onAddManual,
}: {
  load: JobsLoad
  filters: FilterState
  onFilters: (filters: FilterState) => void
  deletingId: string | null
  deleteError: string | null
  onDelete: (id: string) => void
  onAddManual: () => void
}) {
  const [sortOpen, setSortOpen] = useState(false)
  const jobs = load.status === 'ready' ? load.jobs : []
  const shown = jobs.filter((job) => jobPasses(job, filters))

  return (
    <section className="listpane has-filters">
      <FilterBar filters={filters} onChange={onFilters} />
      <ListCard
        title={load.status === 'ready' ? `${shown.length} Jobs` : 'Jobs'}
        actions={
          <>
            <div className="sort">
              <Button size="sm" aria-expanded={sortOpen} onClick={() => setSortOpen((open) => !open)}>
                Sort
              </Button>
              {sortOpen && (
                <div className="sortmenu">
                  <MenuItem selected>Posted date</MenuItem>
                </div>
              )}
            </div>
            <Button size="sm" disabled>
              Refresh
            </Button>
            <Button variant="primary" size="sm" icon={<PlusIcon />} onClick={onAddManual}>
              Manual Job
            </Button>
          </>
        }
      >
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
        {load.status === 'ready' && jobs.length === 0 && <EmptyState compact title="No Jobs yet." />}
        {load.status === 'ready' && jobs.length > 0 && shown.length === 0 && (
          <EmptyState compact title="No Jobs pass these Filters." />
        )}
        {load.status === 'ready' &&
          shown.map((job) => (
            <ListRow
              key={job.id}
              title={job.title}
              meta={jobMeta(job)}
              to={`/jobs/${encodeURIComponent(job.id)}`}
              actionsOnHover
              actions={
                <IconButton
                  tone="danger"
                  icon={<TrashIcon />}
                  label={`Delete ${job.title} at ${job.company}`}
                  disabled={deletingId === job.id}
                  onClick={() => onDelete(job.id)}
                />
              }
            />
          ))}
      </ListCard>
    </section>
  )
}
