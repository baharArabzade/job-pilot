// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// The Job Page as two tabs (variant B, the one chosen; A and C were dropped):
//   Overview  the job ad on top. Once Applied: a frozen copy of the Cover Letter and CV Version that were sent.
//             Before Applied, two options to compare: A shows the current letter + CV marked "not sent",
//             B shows only a status line.
//   CV            pick the CV Version for this Job, or upload one right there
//   Cover Letter  where the letter stands (chosen or not), then the chat that writes it. Mark as Applied is only
//                 on the Overview.

import { useState } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { SelectionCard } from '../../../shared/components/selection-card/selection-card.tsx'
import { Chip } from '../../../shared/components/chip/chip.tsx'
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
import {
  Composer,
  CvPicker,
  LetterCard,
  Messages,
  NoProfile,
  EnvelopeIcon,
  WriteButton,
  type ChatProps,
} from './chat-parts.tsx'
import { optionPdf, type AppliedRecord, type CvOption } from './fake-model.ts'
import { ApplySteps } from './apply-steps.tsx'
import { CvTab } from './cv-tab.tsx'

export type OverviewVariant = 'A' | 'B'

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export type JobPageProps = {
  job: Job
  busy: boolean
  error: string | null
  onBack: () => void
  onDelete: () => void
  /** null when there is no Profile, so there is no Job Chat. */
  chat: ChatProps | null
  applied: AppliedRecord | null
  onMarkApplied: () => void
  onUpload: (option: CvOption) => void
  overview: OverviewVariant
}

function JobHeader({ job, busy, error, onBack, onDelete, applied }: JobPageProps) {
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
        {applied ? <Chip tone="accent">Applied · {longDate(applied.on)}</Chip> : <Chip>Not applied</Chip>}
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
              Change it on the Cover Letter tab
            </Button>
          )}
        </Inline>
        {chosen && chosen.role === 'letter' ? (
          <LetterCard message={chosen} chosen onUse={() => {}} />
        ) : (
          <Stack gap="md">
            <Text tone="muted">
              {drafts
                ? `${drafts} ${drafts === 1 ? 'draft' : 'drafts'} on the Cover Letter tab, none chosen yet.`
                : 'No Cover Letter yet.'}
            </Text>
            <div>
              {drafts ? (
                <Button variant="primary" onClick={openChat}>
                  Open the Cover Letter tab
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

function CvSection({ chat, sent }: { chat?: ChatProps; sent?: CvOption | null }) {
  const option = sent !== undefined ? sent : chat?.options.find((o) => o.versionId === chat.chat.cvVersionId)
  return (
    <div className="pjc-section pjc-cv">
      <Stack gap="md">
        <Text variant="title">CV</Text>
        {chat ? <CvPicker {...chat} /> : <Text tone="muted">{option ? option.label.replace(' (current)', '') : 'No CV recorded.'}</Text>}
        {option && (
          <div className="pjc-cv__pdf">
            <PdfPreview file={optionPdf(option, (id) => pdfFile({ id, fileName: option.fileName }).url)} />
          </div>
        )}
      </Stack>
    </div>
  )
}

/** Once Applied: the copy kept at that moment. Nothing here changes when the Job Chat does. */
function SentPair({ applied }: { applied: AppliedRecord }) {
  const [copied, setCopied] = useState(false)
  return (
    <Stack gap="md">
      <Stack gap="xs">
        <Text variant="title">What you sent</Text>
        <Text variant="caption" tone="muted">
          Kept as it was when you marked this Job Applied on {longDate(applied.on)}. Changes on the Cover Letter tab don't touch it.
        </Text>
      </Stack>
      <div className="pjc-pair">
        <div className="pjc-section">
          <Stack gap="md">
            <Inline justify="between">
              <Text variant="title">Cover Letter</Text>
              {applied.letter && (
                <Button
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard?.writeText(applied.letter?.body ?? '')
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1500)
                  }}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
            </Inline>
            {applied.letter ? (
              <div className="pjc-letter__body">{applied.letter.body}</div>
            ) : (
              <Text tone="muted">You applied without a Cover Letter from job-pilot.</Text>
            )}
          </Stack>
        </div>
        <CvSection sent={applied.cv} />
      </div>
    </Stack>
  )
}

/** The top of the Cover Letter tab: is there a chosen Cover Letter for this Job, and what does it say? */
function LetterStatus({ chat, applied }: { chat: ChatProps; applied: AppliedRecord | null }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const drafts = chat.chat.messages.filter((m) => m.role === 'letter')
  const found = drafts.find((m) => m.id === chat.chat.chosenLetterId)
  const letter = found && found.role === 'letter' ? found : null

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
        applied
          ? `You applied on ${longDate(applied.on)}. What you sent is kept on the Overview.`
          : "This is the one you'll send."
      }
      actions={
        <Button
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(letter.body)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      }
    >
      <Stack gap="sm">
        <div className={`pjc-letterclip${open ? ' is-open' : ''}`}>{letter.body}</div>
        <div>
          <Button size="sm" variant="link" onClick={() => setOpen(!open)}>
            {open ? 'Show less' : 'Show the whole letter'}
          </Button>
        </div>
      </Stack>
    </SelectionCard>
  )
}

export function JobPageTabs(props: JobPageProps) {
  const { job, chat, applied, onMarkApplied, onUpload, overview } = props
  const [tab, setTab] = useState<'overview' | 'cv' | 'chat'>('overview')
  const letters = chat?.chat.messages.filter((m) => m.role === 'letter').length ?? 0

  return (
    <section className="detailpane span-rest pjc-b">
      <Stack gap="xl">
        <JobHeader {...props} />
        <Inline gap="sm">
          <ToggleChip pressed={tab === 'overview'} onChange={() => setTab('overview')}>
            Overview
          </ToggleChip>
          <ToggleChip pressed={tab === 'cv'} onChange={() => setTab('cv')}>
            CV{chat?.chat.cvConfirmed ? ' · chosen' : ''}
          </ToggleChip>
          <ToggleChip pressed={tab === 'chat'} onChange={() => setTab('chat')}>
            Cover Letter
            {chat?.chat.chosenLetterId ? ' · chosen' : letters ? ` · ${letters} ${letters === 1 ? 'draft' : 'drafts'}` : ''}
          </ToggleChip>
        </Inline>

        {tab === 'overview' && (
          <Stack gap="xl">
            <JobAd job={job} />
            {applied ? (
              <SentPair applied={applied} />
            ) : !chat ? (
              <NoProfile />
            ) : overview === 'A' ? (
              <Stack gap="md">
                <div className="pjc-notsent">
                  <Text>Not applied yet: this letter and CV may still change.</Text>
                </div>
                <div className="pjc-pair">
                  <CoverLetterSection chat={chat} openChat={() => setTab('chat')} />
                  <CvSection chat={chat} />
                </div>
              </Stack>
            ) : (
              <ApplySteps
                job={job}
                chat={chat}
                openChat={() => setTab('chat')}
                openCv={() => setTab('cv')}
                onMarkApplied={onMarkApplied}
              />
            )}
          </Stack>
        )}

        {tab === 'cv' &&
          (chat ? <CvTab job={job} chat={chat} applied={applied} onUpload={onUpload} /> : <NoProfile />)}

        {tab === 'chat' &&
          (chat ? (
            <div className="pjc-b__chat">
              <Stack gap="lg">
                <LetterStatus chat={chat} applied={applied} />
                <Inline justify="between">
                  <Text variant="title">Write it with AI</Text>
                  <Inline gap="xs">
                    <Text variant="label" tone="muted">
                      From {chat.options.find((o) => o.versionId === chat.chat.cvVersionId)?.short ?? 'no CV'}
                    </Text>
                    <Button size="sm" variant="link" onClick={() => setTab('cv')}>
                      Change CV
                    </Button>
                  </Inline>
                </Inline>
                {chat.chat.messages.length === 0 ? (
                  <Stack gap="md">
                    <Text tone="muted">
                      The AI knows this job ad, your CV and your "Not on my CV" notes. Start with a draft, then ask for
                      changes like "more casual" or "mention my React Native work".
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
