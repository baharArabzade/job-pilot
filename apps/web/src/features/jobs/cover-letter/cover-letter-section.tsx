import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../shared/components/button/button.tsx'
import { Hint } from '../../../shared/components/hint/hint.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { InlineError } from '../../../shared/components/inline-error/inline-error.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { fetchProfile, type Profile } from '../../profile/profile.ts'
import { chooseCv, fetchChat, writeCoverLetter, type ChatMessage, type JobChat } from './job-chat.ts'
import './cover-letter.css'

type CvOption = { versionId: string; label: string }

/** Every CV Version as "Frontend CV · v2", newest CV versions first within each CV. */
function cvOptions(profile: Profile): CvOption[] {
  return profile.cvs.flatMap((cv) =>
    cv.versions
      .map((version, index) => ({
        versionId: version.id,
        label: `${cv.name} · v${index + 1}${version.id === cv.currentVersionId ? ' (current)' : ''}`,
      }))
      .reverse(),
  )
}

/**
 * The Cover Letter part of a Job page: pick the CV, press "Write a Cover Letter", and the
 * request and the letter land in the Job Chat. Both are saved, so a refresh keeps them.
 * Later stories add the chat box, choosing a letter, pasting your own, and the tabs.
 */
export function CoverLetterSection({ jobId }: { jobId: string }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [chat, setChat] = useState<JobChat | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [writeError, setWriteError] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    Promise.all([fetchProfile(), fetchChat(jobId)])
      .then(([p, c]) => {
        if (!current) return
        setProfile(p)
        setChat(c)
      })
      .catch((error: unknown) => current && setLoadError(error instanceof Error ? error.message : String(error)))
    return () => {
      current = false
    }
  }, [jobId])

  if (loadError) return <InlineError message={loadError} />
  if (!profile || !chat) {
    return (
      <Text tone="muted" variant="caption">
        Loading the Cover Letter…
      </Text>
    )
  }

  if (!profile.exists) {
    return (
      <section className="cl-section" aria-label="Cover Letter">
        <Stack gap="xs">
          <Text as="h3" variant="heading">
            Cover Letter
          </Text>
          <Text tone="muted">
            Add a CV on your <Link to="/profile">Profile</Link> to write a Cover Letter with AI.
          </Text>
        </Stack>
      </section>
    )
  }

  const options = cvOptions(profile)
  const firstCurrent = profile.cvs[0]?.currentVersionId ?? null
  const cvVersionId = picked ?? chat.cvVersionId ?? firstCurrent
  const labelOf = (id: string | null) => options.find((o) => o.versionId === id)?.label ?? 'a deleted CV'

  async function onPick(versionId: string) {
    setPicked(versionId)
    try {
      setChat(await chooseCv(jobId, versionId))
    } catch (error) {
      setWriteError(error instanceof Error ? error.message : String(error))
    }
  }

  async function onWrite() {
    if (!cvVersionId) return
    setWriting(true)
    setWriteError(null)
    try {
      setChat(await writeCoverLetter(jobId, cvVersionId))
    } catch (error) {
      setWriteError(error instanceof Error ? error.message : String(error))
    } finally {
      setWriting(false)
    }
  }

  return (
    <section className="cl-section" aria-label="Cover Letter">
      <Stack gap="lg">
        <Stack gap="xs">
          <Text as="h3" variant="heading">
            Cover Letter
          </Text>
          {chat.model === 'fake' && (
            <Hint>Practice mode: a free stand-in writes these letters, not Claude. Turn on Bedrock to get real ones.</Hint>
          )}
        </Stack>

        <Inline gap="md" align="end">
          <CvPicker options={options} value={cvVersionId} disabled={writing} onChange={(id) => void onPick(id)} />
          <Button variant="primary" loading={writing} disabled={!cvVersionId} onClick={() => void onWrite()}>
            Write a Cover Letter
          </Button>
        </Inline>

        {writeError && (
          <Inline gap="sm">
            <InlineError message={writeError} />
            <Button size="sm" variant="link" onClick={() => void onWrite()}>
              Try again
            </Button>
          </Inline>
        )}

        <Messages messages={chat.messages} writing={writing} labelOf={labelOf} />
      </Stack>
    </section>
  )
}

function CvPicker({
  options,
  value,
  disabled,
  onChange,
}: {
  options: CvOption[]
  value: string | null
  disabled: boolean
  onChange: (versionId: string) => void
}) {
  const id = useId()
  return (
    <div className="cl-picker">
      <Text as="label" variant="label" tone="muted" htmlFor={id}>
        CV for this Job
      </Text>
      <select
        id={id}
        className="ds-textbox"
        value={value ?? ''}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.versionId} value={option.versionId}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function Messages({
  messages,
  writing,
  labelOf,
}: {
  messages: ChatMessage[]
  writing: boolean
  labelOf: (cvVersionId: string | null) => string
}) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [messages.length, writing])

  if (messages.length === 0 && !writing) return null
  let letterNumber = 0
  return (
    <Stack gap="md" className="cl-messages">
      {messages.map((message) => {
        if (message.kind === 'letter') {
          letterNumber += 1
          return (
            <LetterCard
              key={message.id}
              text={message.text}
              title={`Letter ${letterNumber} · from ${labelOf(message.cvVersionId)}`}
            />
          )
        }
        return (
          <div key={message.id} className={message.author === 'user' ? 'cl-bubble cl-bubble--user' : 'cl-bubble'}>
            {message.text}
          </div>
        )
      })}
      {writing && (
        <Text variant="caption" tone="muted" role="status">
          Writing your Cover Letter… this can take half a minute.
        </Text>
      )}
      <div ref={end} />
    </Stack>
  )
}

function LetterCard({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <article className="cl-letter" aria-label={title}>
      <Inline justify="between">
        <Text variant="label" tone="muted">
          {title}
        </Text>
        <Button
          size="sm"
          onClick={() => {
            void navigator.clipboard?.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </Inline>
      <div className="cl-letter__body">{text}</div>
    </article>
  )
}
