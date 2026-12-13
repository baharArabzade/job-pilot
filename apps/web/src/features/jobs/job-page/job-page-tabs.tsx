// The Job Page as three tabs:
//   Overview      the job ad on top. Before Applied: the three steps of applying. Once Applied:
//                 the copy of the Cover Letter and CV Version that were sent.
//   CV            pick the CV Version for this Job, or upload one right there
//   Cover Letter  where the letter stands (chosen or not), then the chat that writes it

import { useState } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { Chip, ToggleChip } from '../../../shared/components/chip/chip.tsx'
import { Hint } from '../../../shared/components/hint/hint.tsx'
import { IconButton } from '../../../shared/components/icon-button/icon-button.tsx'
import { InlineError } from '../../../shared/components/inline-error/inline-error.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { PdfPreview } from '../../../shared/components/pdf-preview/pdf-preview.tsx'
import { SelectionCard } from '../../../shared/components/selection-card/selection-card.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { EnvelopeIcon } from '../../../shared/icons/envelope-icon.tsx'
import { TrashIcon } from '../../../shared/icons/trash-icon.tsx'
import { pdfFile } from '../../profile/profile.ts'
import { jobMeta, type Job } from '../jobs.ts'
import { PostingText } from '../posting.tsx'
import { ApplySteps } from './apply-steps.tsx'
import { Composer, CopyButton, Messages, NoProfile, WriteButton, type ChatProps } from './chat-parts.tsx'
import { CvTab, type CvUpload } from './cv-tab.tsx'
import { longDate, type Application, type CvOption } from './job-chat.ts'

export type JobPageTabsProps = {
  job: Job
  busy: boolean
  error: string | null
  onBack: () => void
  onDelete: () => void
  /** null when there is no Profile, so there is no Job Chat. */
  chat: ChatProps | null
  /** Still loading the chat and the Profile. */
  loading: boolean
  application: Application | null
  marking: boolean
  onMarkApplied: () => void
  onUndoApplied: () => void
  onUpload: (upload: CvUpload) => Promise<string>
}

type Tab = 'overview' | 'cv' | 'chat'

function JobHeader({ job, busy, error, onBack, onDelete, application }: JobPageTabsProps) {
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
      <Inline gap="sm">
        <Text tone="muted">{jobMeta(job)}</Text>
        {application ? <Chip tone="accent">Applied · {longDate(application.appliedOn)}</Chip> : <Chip>Not applied</Chip>}
      </Inline>
      <InlineError message={error} />
    </Stack>
  )
}

/** The job ad. Long ads are cut to a few lines until "Show the whole ad" is pressed. */
function JobAd({ job }: { job: Job }) {
  const [open, setOpen] = useState(false)
  const long = job.description.length > 700
  return (
    <div className="jp-section">
      <Stack gap="md">
        <Text variant="title">Job ad</Text>
        <div className={long && !open ? 'jp-ad is-cut' : 'jp-ad'}>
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

function SentCv({ option }: { option: CvOption | null }) {
  return (
    <div className="jp-section jp-cv">
      <Stack gap="md">
        <Text variant="title">CV</Text>
        <Text tone="muted">{option ? option.label.replace(' (current)', '') : 'No CV recorded.'}</Text>
        {option && (
          <div className="jp-cv__pdf">
            <PdfPreview file={pdfFile({ id: option.versionId, fileName: option.fileName })} />
          </div>
        )}
      </Stack>
    </div>
  )
}

/** Once Applied: the copy kept at that moment. Nothing here changes when the Job Chat does. */
function SentPair({
  application,
  options,
  onUndo,
}: {
  application: Application
  options: CvOption[]
  onUndo: () => void
}) {
  const cv = options.find((o) => o.versionId === application.cvVersionId) ?? null
  return (
    <Stack gap="md">
      <Stack gap="xs">
        <Text variant="title">What you sent</Text>
        <Inline gap="xs">
          <Text variant="caption" tone="muted">
            Kept as it was when you marked this Job Applied on {longDate(application.appliedOn)}. Changes on the Cover
            Letter tab don't touch it.
          </Text>
          <Button size="sm" variant="link" onClick={onUndo}>
            Not applied after all? Undo
          </Button>
        </Inline>
      </Stack>
      <div className="jp-pair">
        <div className="jp-section">
          <Stack gap="md">
            <Inline justify="between">
              <Text variant="title">Cover Letter</Text>
              {application.coverLetter && <CopyButton text={application.coverLetter} />}
            </Inline>
            {application.coverLetter ? (
              <div className="jp-letter__body">{application.coverLetter}</div>
            ) : (
              <Text tone="muted">You applied without a Cover Letter from job-pilot.</Text>
            )}
          </Stack>
        </div>
        <SentCv option={cv} />
      </div>
    </Stack>
  )
}

/** The top of the Cover Letter tab: is there a chosen Cover Letter for this Job, and what does it say? */
function LetterStatus({ chat, application }: { chat: ChatProps; application: Application | null }) {
  const [open, setOpen] = useState(false)
  const drafts = chat.letters
  const letter = drafts.find((l) => l.id === chat.chat.chosenLetterId)

  if (!letter) {
    return (
      <SelectionCard
        state="empty"
        icon={<EnvelopeIcon />}
        label="Cover Letter for this Job"
        title="No Cover Letter yet"
        description={
          drafts.length
            ? `${drafts.length} ${drafts.length === 1 ? 'draft' : 'drafts'} below. Pick one with "Use as Cover Letter".`
            : 'Start below with "Write a Cover Letter".'
        }
      />
    )
  }
  return (
    <SelectionCard
      state="chosen"
      icon={<EnvelopeIcon />}
      label="Cover Letter for this Job"
      title={`Letter ${letter.number} · ${letter.source === 'pasted' ? 'pasted by you' : 'written with AI'}`}
      description={
        application
          ? `You applied on ${longDate(application.appliedOn)}. What you sent is kept on the Overview.`
          : "This is the one you'll send."
      }
      actions={<CopyButton text={letter.body} />}
    >
      <Stack gap="sm">
        <div className={`jp-letterclip${open ? ' is-open' : ''}`}>{letter.body}</div>
        <div>
          <Button size="sm" variant="link" onClick={() => setOpen(!open)}>
            {open ? 'Show less' : 'Show the whole letter'}
          </Button>
        </div>
      </Stack>
    </SelectionCard>
  )
}

function CoverLetterTab({
  chat,
  application,
  openCv,
}: {
  chat: ChatProps
  application: Application | null
  openCv: () => void
}) {
  return (
    <div className="jp-chat">
      <Stack gap="lg">
        <LetterStatus chat={chat} application={application} />
        <Inline justify="between">
          <Text variant="title">Write it with AI</Text>
          <Inline gap="xs">
            <Text variant="label" tone="muted">
              From {chat.cvVersionId ? chat.cvShort(chat.cvVersionId) : 'no CV'}
            </Text>
            <Button size="sm" variant="link" onClick={openCv}>
              Change CV
            </Button>
          </Inline>
        </Inline>
        {chat.chat.model === 'fake' && (
          <Hint>Practice mode: answers come from a free stand-in, not the real AI.</Hint>
        )}
        {chat.chat.messages.length === 0 && !chat.pending ? (
          <Stack gap="md">
            <Text tone="muted">
              The AI knows this job ad, your CV and your "Not on my CV" notes. Start with a draft, then ask for changes
              like "more casual" or "mention my React Native work".
            </Text>
            <div>
              <WriteButton thinking={chat.thinking} cvVersionId={chat.cvVersionId} onWrite={chat.onWrite} />
            </div>
            {chat.failed && <Messages {...chat} />}
          </Stack>
        ) : (
          <Messages {...chat} letterLarge />
        )}
        <Composer thinking={chat.thinking} onSend={chat.onSend} />
      </Stack>
    </div>
  )
}

export function JobPageTabs(props: JobPageTabsProps) {
  const { job, chat, loading, application, marking, onMarkApplied, onUndoApplied, onUpload } = props
  const [tab, setTab] = useState<Tab>('overview')
  const letters = chat?.letters.length ?? 0
  const cvChosen = Boolean(chat?.chat.cvConfirmed && chat.options.some((o) => o.versionId === chat.cvVersionId))

  const body = (content: (chat: ChatProps) => React.ReactNode) =>
    loading ? (
      <Text tone="muted">Loading…</Text>
    ) : chat ? (
      content(chat)
    ) : (
      <NoProfile />
    )

  return (
    <section className="detailpane span-rest jp">
      <Stack gap="xl">
        <JobHeader {...props} />
        <Inline gap="sm">
          <ToggleChip pressed={tab === 'overview'} onChange={() => setTab('overview')}>
            Overview
          </ToggleChip>
          <ToggleChip pressed={tab === 'cv'} onChange={() => setTab('cv')}>
            CV{cvChosen ? ' · chosen' : ''}
          </ToggleChip>
          <ToggleChip pressed={tab === 'chat'} onChange={() => setTab('chat')}>
            Cover Letter
            {chat?.chat.chosenLetterId ? ' · chosen' : letters ? ` · ${letters} ${letters === 1 ? 'draft' : 'drafts'}` : ''}
          </ToggleChip>
        </Inline>

        {tab === 'overview' && (
          <Stack gap="xl">
            <JobAd job={job} />
            {application ? (
              <SentPair application={application} options={chat?.options ?? []} onUndo={onUndoApplied} />
            ) : (
              body((c) => (
                <ApplySteps
                  job={job}
                  chat={c}
                  marking={marking}
                  openChat={() => setTab('chat')}
                  openCv={() => setTab('cv')}
                  onMarkApplied={onMarkApplied}
                />
              ))
            )}
          </Stack>
        )}

        {tab === 'cv' && body((c) => <CvTab job={job} chat={c} applied={Boolean(application)} onUpload={onUpload} />)}

        {tab === 'chat' && body((c) => <CoverLetterTab chat={c} application={application} openCv={() => setTab('cv')} />)}
      </Stack>
    </section>
  )
}
