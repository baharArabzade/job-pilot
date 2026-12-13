import { Button } from '../../shared/components/button/button.tsx'
import { IconButton } from '../../shared/components/icon-button/icon-button.tsx'
import { InlineError } from '../../shared/components/inline-error/inline-error.tsx'
import { TrashIcon } from '../../shared/icons/trash-icon.tsx'
import { CoverLetterSection } from './cover-letter/cover-letter-section.tsx'
import { jobMeta, type Job } from './jobs.ts'
import { PostingText } from './posting.tsx'

/** One Job in full: its Cover Letter, the posting text, a link to the original, and delete. */
export function JobPage({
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
          <Button size="sm" onClick={onBack}>
            ← Jobs
          </Button>
          <IconButton
            tone="danger"
            size="lg"
            icon={<TrashIcon />}
            label={`Delete ${job.title} at ${job.company}`}
            disabled={busy}
            onClick={onDelete}
          />
        </div>
        <h2>{job.title}</h2>
        <p className="meta">{jobMeta(job)}</p>
        <InlineError message={error} />
        <div className="jobcoverletter">
          <CoverLetterSection key={job.id} jobId={job.id} />
        </div>
        <PostingText text={job.description} />
        <a href={job.url}>
          View {job.title} at {job.company}
        </a>
      </div>
    </section>
  )
}
