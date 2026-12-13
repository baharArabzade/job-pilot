// The Overview before Applied: the three steps of applying to one Job, with progress.
//   1 CV            pick the CV Version for this Job (or upload a tweaked one), then "Use this CV"
//   2 Cover Letter  write it with AI on the Cover Letter tab (main way), or paste your own
//   3 Apply         copy / download / open the ad, apply on the company's site, then Mark as Applied

import { useState, type ReactNode } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { TextAreaField } from '../../../shared/components/text-field/text-field.tsx'
import { CheckIcon } from '../../../shared/icons/check-icon.tsx'
import { pdfUrl } from '../../profile/profile.ts'
import type { Job } from '../jobs.ts'
import { CopyButton, CvPicker, WriteButton, type ChatProps } from './chat-parts.tsx'

type StepState = 'done' | 'current' | 'todo'

function Step({
  number,
  title,
  summary,
  state,
  open,
  onOpen,
  last = false,
  children,
}: {
  number: number
  title: string
  summary: ReactNode
  state: StepState
  open: boolean
  onOpen: () => void
  last?: boolean
  children: ReactNode
}) {
  return (
    <li className={`jp-step is-${state}${open ? ' is-open' : ''}${last ? ' is-last' : ''}`}>
      <div className="jp-step__rail">
        <span className="jp-step__marker" aria-hidden="true">
          {state === 'done' ? <CheckIcon /> : number}
        </span>
      </div>
      <div className="jp-step__body">
        <Stack gap="md">
          <Inline justify="between" align="start">
            <Stack gap="xs">
              <Text variant="heading">
                <span className="ds-visually-hidden">
                  Step {number}, {state === 'done' ? 'done' : state === 'current' ? 'next' : 'to do'}:{' '}
                </span>
                {title}
              </Text>
              <Text variant="label" tone="muted">
                {summary}
              </Text>
            </Stack>
            {!open && (
              <Button size="sm" variant="link" onClick={onOpen}>
                {state === 'done' ? 'Change' : 'Open'}
              </Button>
            )}
          </Inline>
          {open && <div className="jp-step__content">{children}</div>}
        </Stack>
      </div>
    </li>
  )
}

/** Pasting a letter written elsewhere. It becomes the Cover Letter. */
export function PasteLetter({ onPaste, onCancel }: { onPaste: ChatProps['onPasteLetter']; onCancel: () => void }) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <Stack gap="md">
      <TextAreaField
        label="Your Cover Letter"
        hint="Paste the letter you wrote yourself. It becomes your Cover Letter for this Job."
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Inline gap="sm">
        <Button
          variant="primary"
          disabled={!text.trim()}
          loading={saving}
          onClick={async () => {
            setSaving(true)
            const saved = await onPaste(text)
            setSaving(false)
            if (saved) onCancel()
          }}
        >
          Use this letter
        </Button>
        <Button variant="decline" onClick={onCancel}>
          Cancel
        </Button>
      </Inline>
    </Stack>
  )
}

export function ApplySteps({
  job,
  chat,
  marking,
  openChat,
  openCv,
  onMarkApplied,
}: {
  job: Job
  chat: ChatProps
  marking: boolean
  openChat: () => void
  openCv: () => void
  onMarkApplied: () => void
}) {
  const state = chat.chat
  const cv = chat.options.find((o) => o.versionId === chat.cvVersionId)
  const drafts = chat.letters
  const letter = drafts.find((l) => l.id === state.chosenLetterId) ?? null
  const [pasting, setPasting] = useState(false)

  const done = [state.cvConfirmed && Boolean(cv), Boolean(letter), false]
  const current = done.indexOf(false)
  const [picked, setPicked] = useState<number | null>(null)
  const open = picked ?? current
  const stepState = (i: number): StepState => (done[i] ? 'done' : i === current ? 'current' : 'todo')
  const doneCount = done.filter(Boolean).length

  return (
    <div className="jp-section jp-steps">
      <Stack gap="lg">
        <Stack gap="sm">
          <Inline justify="between">
            <Text variant="title">Your application</Text>
            <Text variant="label" tone="muted">
              {doneCount} of 3 done
            </Text>
          </Inline>
          <div
            className="jp-progress"
            role="progressbar"
            aria-label="Your application"
            aria-valuemin={0}
            aria-valuemax={3}
            aria-valuenow={doneCount}
          >
            {done.map((d, i) => (
              <span key={i} className={d ? 'is-done' : i === current ? 'is-current' : ''} />
            ))}
          </div>
        </Stack>

        <ol className="jp-steplist">
          <Step
            number={1}
            title="Finalize your CV"
            state={stepState(0)}
            open={open === 0}
            onOpen={() => setPicked(0)}
            summary={done[0] && cv ? cv.short : 'Pick the CV to send for this Job'}
          >
            <Stack gap="md">
              <CvPicker {...chat} />
              <Inline gap="lg">
                {cv && (
                  <a href={pdfUrl(cv.versionId)} target="_blank" rel="noreferrer">
                    Preview PDF ↗
                  </a>
                )}
                <Button size="sm" variant="link" onClick={openCv}>
                  Choose another or upload one
                </Button>
              </Inline>
              <Text variant="caption" tone="muted">
                Missing a skill this ad asks for? Fix the PDF and upload it on the CV tab as a new version.
              </Text>
              <div>
                <Button
                  variant="primary"
                  disabled={!cv}
                  onClick={() => {
                    if (cv) chat.onConfirmCv(cv.versionId)
                    setPicked(null)
                  }}
                >
                  Use this CV
                </Button>
              </div>
            </Stack>
          </Step>

          <Step
            number={2}
            title="Write your Cover Letter"
            state={stepState(1)}
            open={open === 1}
            onOpen={() => setPicked(1)}
            summary={
              letter
                ? `Letter ${letter.number} chosen · ${letter.source === 'pasted' ? 'pasted by you' : 'written with AI'}`
                : drafts.length
                  ? `${drafts.length} ${drafts.length === 1 ? 'draft' : 'drafts'}, none chosen yet`
                  : 'Not started'
            }
          >
            {pasting ? (
              <PasteLetter
                onPaste={chat.onPasteLetter}
                onCancel={() => {
                  setPasting(false)
                  setPicked(null)
                }}
              />
            ) : letter ? (
              <Stack gap="md">
                <div className="jp-step__excerpt">{letter.body.split('\n\n').slice(0, 2).join('\n\n')}…</div>
                <Inline gap="sm">
                  <Button onClick={openChat}>Change it with AI</Button>
                  <Button variant="link" onClick={() => setPasting(true)}>
                    Paste a different letter
                  </Button>
                </Inline>
              </Stack>
            ) : (
              <Stack gap="md">
                <div className="jp-option">
                  <Stack gap="sm">
                    <Text variant="item">Write it with AI</Text>
                    <Text variant="label" tone="muted">
                      {drafts.length
                        ? 'You have drafts on the Cover Letter tab. Pick one with "Use as Cover Letter".'
                        : 'Drafted from this ad and your CV. Then ask for changes until it sounds like you.'}
                    </Text>
                    <div>
                      {drafts.length ? (
                        <Button variant="primary" onClick={openChat}>
                          Continue writing
                        </Button>
                      ) : (
                        <WriteButton
                          thinking={chat.thinking}
                          cvVersionId={chat.cvVersionId}
                          onWrite={() => {
                            openChat()
                            chat.onWrite()
                          }}
                        />
                      )}
                    </div>
                  </Stack>
                </div>
                <Inline gap="xs">
                  <Text variant="label" tone="muted">
                    Wrote one yourself?
                  </Text>
                  <Button size="sm" variant="link" onClick={() => setPasting(true)}>
                    Paste your own
                  </Button>
                </Inline>
              </Stack>
            )}
          </Step>

          <Step
            number={3}
            title={`Apply on ${job.company}'s site`}
            state={stepState(2)}
            open={open === 2}
            onOpen={() => setPicked(2)}
            last
            summary="Paste your letter and upload your CV there, then come back"
          >
            <Stack gap="lg">
              <ul className="jp-checklist">
                <li>
                  <CopyButton text={letter?.body ?? ''} label="Copy Cover Letter" disabled={!letter} />
                  {!letter && (
                    <Text variant="caption" tone="muted">
                      No Cover Letter chosen
                    </Text>
                  )}
                </li>
                <li>
                  {cv ? (
                    <a href={pdfUrl(cv.versionId, { download: true })} download={cv.fileName}>
                      Download {cv.short} (PDF)
                    </a>
                  ) : (
                    <Text tone="muted">No CV picked</Text>
                  )}
                </li>
                <li>
                  <a href={job.url} target="_blank" rel="noreferrer">
                    Open the ad on {job.company}'s site ↗
                  </a>
                </li>
              </ul>
              <div className="jp-step__finish">
                <Inline justify="between">
                  <Text tone="muted">Sent it?</Text>
                  <Button variant="primary" loading={marking} onClick={onMarkApplied}>
                    Mark as Applied
                  </Button>
                </Inline>
              </div>
            </Stack>
          </Step>
        </ol>
      </Stack>
    </div>
  )
}
