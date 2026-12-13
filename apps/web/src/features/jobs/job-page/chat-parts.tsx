// The small pieces of the Job Chat. The tabs decide the layout around them.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../shared/components/button/button.tsx'
import { Chip } from '../../../shared/components/chip/chip.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import { copyText, type CvOption, type JobChat, type Letter } from './job-chat.ts'

/** Everything the tabs need to show and change one Job's chat. */
export type ChatProps = {
  chat: JobChat
  options: CvOption[]
  /** The CV in use: the chat's own, or the starting CV before anything was saved. */
  cvVersionId: string | null
  letters: Letter[]
  /** "Frontend CV · v2", or "a deleted CV". */
  cvShort: (versionId: string | null) => string
  /** The AI is answering. */
  thinking: boolean
  /** What the user just sent, shown until the answer arrives (or it fails). */
  pending: string | null
  /** Why the last message got no answer. */
  failed: string | null
  onSend: (text: string) => void
  onWrite: () => void
  onRetry: () => void
  onChooseCv: (versionId: string) => void
  onConfirmCv: (versionId: string) => void
  onPasteLetter: (text: string) => Promise<boolean>
  onUseLetter: (id: string) => void
}

/** A Copy button that says "Copied" for a moment. */
export function CopyButton({ text, label = 'Copy', disabled }: { text: string; label?: string; disabled?: boolean }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <Button
      size="sm"
      disabled={disabled}
      onClick={() => {
        copyText(text)
        setCopied(true)
      }}
    >
      {copied ? 'Copied' : label}
    </Button>
  )
}

export function CvPicker({ cvVersionId, options, onChooseCv }: Pick<ChatProps, 'cvVersionId' | 'options' | 'onChooseCv'>) {
  const id = useId()
  return (
    <div className="jp-picker">
      <Text as="label" variant="label" tone="muted" htmlFor={id}>
        CV for this Job
      </Text>
      <select id={id} className="ds-textbox" value={cvVersionId ?? ''} onChange={(e) => onChooseCv(e.target.value)}>
        {!cvVersionId && <option value="">Choose a CV</option>}
        {options.map((option) => (
          <option key={option.versionId} value={option.versionId}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export function LetterCard({
  letter,
  cvShort,
  chosen,
  onUse,
  large = false,
}: {
  letter: Letter
  cvShort: ChatProps['cvShort']
  chosen: boolean
  onUse: () => void
  large?: boolean
}) {
  return (
    <div className={`jp-letter${chosen ? ' is-chosen' : ''}${large ? ' is-large' : ''}`}>
      <Inline justify="between">
        <Inline gap="sm">
          <Text variant="label" tone="muted">
            Letter {letter.number} · {letter.source === 'pasted' ? 'pasted by you' : `from ${cvShort(letter.cvVersionId)}`}
          </Text>
          {chosen && <Chip tone="accent">Cover Letter</Chip>}
        </Inline>
        <Inline gap="sm">
          <CopyButton text={letter.body} />
          {!chosen && (
            <Button size="sm" variant="primary" onClick={onUse}>
              Use as Cover Letter
            </Button>
          )}
        </Inline>
      </Inline>
      <div className="jp-letter__body">{letter.body}</div>
    </div>
  )
}

export function Messages({
  chat,
  letters,
  cvShort,
  thinking,
  pending,
  failed,
  onRetry,
  onUseLetter,
  letterLarge = false,
}: Pick<ChatProps, 'chat' | 'letters' | 'cvShort' | 'thinking' | 'pending' | 'failed' | 'onRetry' | 'onUseLetter'> & {
  letterLarge?: boolean
}) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [chat.messages.length, thinking])

  return (
    <Stack gap="md">
      {chat.messages.map((message) => {
        if (message.kind === 'message') {
          return (
            <div key={message.id} className="jp-bubble jp-bubble--user">
              {message.text}
            </div>
          )
        }
        if (message.kind === 'answer') {
          return (
            <div key={message.id} className="jp-bubble">
              {message.text}
            </div>
          )
        }
        if (message.kind === 'cv-switch') {
          return (
            <Text key={message.id} variant="caption" tone="muted" className="jp-divider">
              Now using {cvShort(message.cvVersionId)}
            </Text>
          )
        }
        const letter = letters.find((l) => l.id === message.id)
        if (!letter) return null
        return (
          <Stack key={message.id} gap="sm">
            <div className={letter.source === 'pasted' ? 'jp-bubble jp-bubble--user' : 'jp-bubble'}>{letter.intro}</div>
            <LetterCard
              letter={letter}
              cvShort={cvShort}
              large={letterLarge}
              chosen={chat.chosenLetterId === letter.id}
              onUse={() => onUseLetter(letter.id)}
            />
          </Stack>
        )
      })}
      {pending && <div className="jp-bubble jp-bubble--user">{pending}</div>}
      {thinking && (
        <Text variant="caption" tone="muted">
          Writing… this takes up to half a minute.
        </Text>
      )}
      {failed && (
        <div className="jp-failed" role="alert">
          <Stack gap="sm">
            <Text variant="item">No answer from the AI</Text>
            <Text variant="label">{failed}</Text>
            <div>
              <Button size="sm" onClick={onRetry}>
                Try again
              </Button>
            </div>
          </Stack>
        </div>
      )}
      <div ref={end} />
    </Stack>
  )
}

export function Composer({ thinking, onSend, placeholder }: Pick<ChatProps, 'thinking' | 'onSend'> & { placeholder?: string }) {
  const [text, setText] = useState('')
  const send = () => {
    if (!text.trim() || thinking) return
    onSend(text.trim())
    setText('')
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }
  return (
    <div className="jp-composer">
      <textarea
        aria-label="Message"
        className="ds-textbox ds-textbox--multiline"
        rows={2}
        placeholder={placeholder ?? 'Ask for changes, e.g. "make it more casual"'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <Button variant="primary" onClick={send} disabled={!text.trim() || thinking}>
        Send
      </Button>
    </div>
  )
}

export function WriteButton({ thinking, cvVersionId, onWrite }: Pick<ChatProps, 'thinking' | 'cvVersionId' | 'onWrite'>) {
  return (
    <Button variant="primary" onClick={onWrite} loading={thinking} disabled={!cvVersionId}>
      Write a Cover Letter
    </Button>
  )
}

export function NoProfile() {
  return (
    <div className="jp-noprofile">
      <Stack gap="sm">
        <Text variant="heading">Job Chat is off</Text>
        <Text tone="muted">
          Add a CV on your <Link to="/profile">Profile</Link> to write a Cover Letter.
        </Text>
      </Stack>
    </div>
  )
}
