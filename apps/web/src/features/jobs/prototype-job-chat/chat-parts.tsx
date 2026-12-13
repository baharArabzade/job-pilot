// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// The small pieces every variant uses. Each variant decides the layout around them.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../shared/components/button/button.tsx'
import { Chip } from '../../../shared/components/chip/chip.tsx'
import { Inline } from '../../../shared/components/inline/inline.tsx'
import { Stack } from '../../../shared/components/stack/stack.tsx'
import { Text } from '../../../shared/components/text/text.tsx'
import type { ChatMessage, ChatState, CvOption } from './fake-model.ts'

export type ChatProps = {
  chat: ChatState
  options: CvOption[]
  onSend: (text: string) => void
  onWrite: () => void
  onChooseCv: (versionId: string) => void
  onConfirmCv: (confirmed: boolean) => void
  onPasteLetter: (text: string) => void
  onUseLetter: (id: string) => void
}

export function CvPicker({ chat, options, onChooseCv }: Pick<ChatProps, 'chat' | 'options' | 'onChooseCv'>) {
  const id = useId()
  return (
    <div className="pjc-picker">
      <Text as="label" variant="label" tone="muted" htmlFor={id}>
        CV for this Job
      </Text>
      <select id={id} className="ds-textbox" value={chat.cvVersionId ?? ''} onChange={(e) => onChooseCv(e.target.value)}>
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
  message,
  chosen,
  onUse,
  large = false,
}: {
  message: Extract<ChatMessage, { role: 'letter' }>
  chosen: boolean
  onUse: () => void
  large?: boolean
}) {
  const [copied, setCopied] = useState(false)
  return (
    <div className={`pjc-letter${chosen ? ' is-chosen' : ''}${large ? ' is-large' : ''}`}>
      <Inline justify="between">
        <Inline gap="sm">
          <Text variant="label" tone="muted">
            Letter {message.number} · {message.source === 'pasted' ? 'pasted by you' : `from ${message.cvLabel}`}
          </Text>
          {chosen && <Chip tone="accent">Cover Letter</Chip>}
        </Inline>
        <Inline gap="sm">
          <Button
            size="sm"
            onClick={() => {
              void navigator.clipboard?.writeText(message.body)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          {!chosen && (
            <Button size="sm" variant="primary" onClick={onUse}>
              Use as Cover Letter
            </Button>
          )}
        </Inline>
      </Inline>
      <div className="pjc-letter__body">{message.body}</div>
    </div>
  )
}

export function Messages({ chat, onUseLetter, letterLarge = false }: Pick<ChatProps, 'chat' | 'onUseLetter'> & { letterLarge?: boolean }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [chat.messages.length, chat.thinking])

  return (
    <Stack gap="md">
      {chat.messages.map((message) => {
        if (message.role === 'user') {
          return (
            <div key={message.id} className="pjc-bubble pjc-bubble--user">
              {message.text}
            </div>
          )
        }
        if (message.role === 'answer') {
          return (
            <div key={message.id} className="pjc-bubble">
              {message.text}
            </div>
          )
        }
        if (message.role === 'cv-switch') {
          return (
            <Text key={message.id} variant="caption" tone="muted" className="pjc-divider">
              Now using {message.cvLabel}
            </Text>
          )
        }
        return (
          <Stack key={message.id} gap="sm">
            <div className={message.source === 'pasted' ? 'pjc-bubble pjc-bubble--user' : 'pjc-bubble'}>{message.intro}</div>
            <LetterCard
              message={message}
              large={letterLarge}
              chosen={chat.chosenLetterId === message.id}
              onUse={() => onUseLetter(message.id)}
            />
          </Stack>
        )
      })}
      {chat.thinking && (
        <Text variant="caption" tone="muted">
          Writing…
        </Text>
      )}
      <div ref={end} />
    </Stack>
  )
}

export function Composer({ chat, onSend, placeholder }: Pick<ChatProps, 'chat' | 'onSend'> & { placeholder?: string }) {
  const [text, setText] = useState('')
  const send = () => {
    if (!text.trim() || chat.thinking) return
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
    <div className="pjc-composer">
      <textarea
        aria-label="Message"
        className="ds-textbox ds-textbox--multiline"
        rows={2}
        placeholder={placeholder ?? 'Ask for changes, e.g. "make it more casual"'}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <Button variant="primary" onClick={send} disabled={!text.trim() || chat.thinking}>
        Send
      </Button>
    </div>
  )
}

export function WriteButton({ chat, onWrite }: Pick<ChatProps, 'chat' | 'onWrite'>) {
  return (
    <Button variant="primary" onClick={onWrite} loading={chat.thinking}>
      Write a Cover Letter
    </Button>
  )
}

export function NoProfile() {
  return (
    <div className="pjc-noprofile">
      <Stack gap="sm">
        <Text variant="heading">Job Chat is off</Text>
        <Text tone="muted">
          Add a CV on your <Link to="/profile">Profile</Link> to write a Cover Letter.
        </Text>
      </Stack>
    </div>
  )
}

/** An envelope, for the Cover Letter. (A real build would move it to shared/icons.) */
export function EnvelopeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm1 3.2V17h14V8.2l-7 4.7-7-4.7ZM6.4 7 12 10.7 17.6 7H6.4Z"
      />
    </svg>
  )
}
