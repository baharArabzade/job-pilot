// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// The Job Page as two tabs (variant B, the one chosen; A and C were dropped):
//   Overview  the job ad on top; under it the chosen Cover Letter and a Preview of the CV Version for this Job
//   Job Chat  the back-and-forth that writes and changes the letter

import { useState } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { IconButton } from '../../../shared/components/icon-button/icon-button.tsx'
import { InlineError } from '../../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { PdfPreview } from '../../../shared/components/pdf-preview/pdf-preview.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { ToggleChip } from '../../../shared/components/chip/chip.tsx'
import { TrashIcon } from '../../../shared/icons/trash-icon.tsx'
import { pdfFile } from '../../profile/profile.ts'
import { jobMeta, type Job } from '../jobs.ts'
import { PostingText } from '../posting.tsx'
import { Composer, CvPicker, LetterCard, Messages, NoProfile, WriteButton, type ChatProps } from './chat-parts.tsx'

export type JobPageProps = {
  job: Job
  busy: boolean
  error: string | null
  onBack: () => void
  onDelete: () => void
  /** null when there is no Profile, so there is no Job Chat. */
  chat: ChatProps | null
}

function JobHeader({ job, busy, error, onBack, onDelete }: Omit<JobPageProps, 'chat'>) {
  return (
    <Stack gap="sm">
      <Inline justify="between">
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
      </Inline>
      <Text as="h2" variant="display">
        {job.title}
      </Text>
      <Text tone="muted">{jobMeta(job)}</Text>
      <InlineError message={error} />
    </Stack>
  )
}

/** The job ad. Long ads are cut to a few lines until "Show the whole ad" is pressed. */
function JobAd({ job }: { job: Job }) {
  const [open, setOpen] = useState(false)
  const long = job.description.length > 700
  return (
    <div className="pjc-section">
      <Stack gap="md">
        <Text variant="title">Job ad</Text>
        <div className={long && !open ? 'pjc-ad is-cut' : 'pjc-ad'}>
          <PostingText text={job.description} />
        </div>
        <Inline gap="lg">
          {long && (
            <Button size="sm" variant="link" onClick={() => setOpen(!open)}>
              {open ? 'Show less' : 'Show the whole ad'}
            </Button>
          )}
          <a href={job.url}>
            View {job.title} at {job.company}
          </a>
        </Inline>
      </Stack>
    </div>
  )
}

function CoverLetterSection({ chat, openChat }: { chat: ChatProps; openChat: () => void }) {
  const chosen = chat.chat.messages.find((m) => m.id === chat.chat.chosenLetterId)
  const drafts = chat.chat.messages.filter((m) => m.role === 'letter').length
  return (
    <div className="pjc-section">
      <Stack gap="md">
        <Inline justify="between">
          <Text variant="title">Cover Letter</Text>
          {chosen && (
            <Button size="sm" variant="link" onClick={openChat}>
              Change it in Job Chat
            </Button>
          )}
        </Inline>
        {chosen && chosen.role === 'letter' ? (
          <LetterCard message={chosen} chosen onUse={() => {}} />
        ) : (
          <Stack gap="md">
            <Text tone="muted">
              {drafts
                ? `${drafts} ${drafts === 1 ? 'draft' : 'drafts'} in the Job Chat, none chosen yet.`
                : 'No Cover Letter yet.'}
            </Text>
            <div>
              {drafts ? (
                <Button variant="primary" onClick={openChat}>
                  Open Job Chat
                </Button>
              ) : (
                <WriteButton
                  chat={chat.chat}
                  onWrite={() => {
                    openChat()
                    chat.onWrite()
                  }}
                />
              )}
            </div>
          </Stack>
        )}
      </Stack>
    </div>
  )
}

function CvSection({ chat }: { chat: ChatProps }) {
  const option = chat.options.find((o) => o.versionId === chat.chat.cvVersionId)
  return (
    <div className="pjc-section pjc-cv">
      <Stack gap="md">
        <Text variant="title">CV</Text>
        <CvPicker {...chat} />
        {option && (
          <div className="pjc-cv__pdf">
            <PdfPreview file={pdfFile({ id: option.versionId, fileName: option.fileName })} />
          </div>
        )}
      </Stack>
    </div>
  )
}

export function JobPageTabs(props: JobPageProps) {
  const { job, chat } = props
  const [tab, setTab] = useState<'overview' | 'chat'>('overview')
  const letters = chat?.chat.messages.filter((m) => m.role === 'letter').length ?? 0

  return (
    <section className="detailpane span-rest pjc-b">
      <Stack gap="xl">
        <JobHeader {...props} />
        <Inline gap="sm">
          <ToggleChip pressed={tab === 'overview'} onChange={() => setTab('overview')}>
            Overview
          </ToggleChip>
          <ToggleChip pressed={tab === 'chat'} onChange={() => setTab('chat')}>
            Job Chat{letters ? ` · ${letters} ${letters === 1 ? 'letter' : 'letters'}` : ''}
          </ToggleChip>
        </Inline>

        {tab === 'overview' && (
          <Stack gap="xl">
            <JobAd job={job} />
            {chat ? (
              <div className="pjc-pair">
                <CoverLetterSection chat={chat} openChat={() => setTab('chat')} />
                <CvSection chat={chat} />
              </div>
            ) : (
              <NoProfile />
            )}
          </Stack>
        )}

        {tab === 'chat' &&
          (chat ? (
            <div className="pjc-b__chat">
              <Stack gap="lg">
                <div className="pjc-b__picker">
                  <CvPicker {...chat} />
                </div>
                {chat.chat.messages.length === 0 ? (
                  <Stack gap="md">
                    <Text tone="muted">
                      The AI knows this job ad, the CV above, and your "Not on my CV" notes. Ask it anything about this
                      Job, or start with a letter.
                    </Text>
                    <div>
                      <WriteButton chat={chat.chat} onWrite={chat.onWrite} />
                    </div>
                  </Stack>
                ) : (
                  <Messages {...chat} letterLarge />
                )}
                <Composer {...chat} />
              </Stack>
            </div>
          ) : (
            <NoProfile />
          ))}
      </Stack>
    </section>
  )
}
