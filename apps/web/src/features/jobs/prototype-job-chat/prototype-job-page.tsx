// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// The Job Page with a Job Chat on the real /jobs/:jobId route. Variant B (tabs) won; A and C were dropped.
// The floating bar fakes "no Profile", resets the chat, undoes Applied, and flips the Overview
// before Applied between A (letter + CV, marked "not sent") and B (job ad + a status line). ?overview=A|B
// Jobs and the Profile are read from the real API; the model is fake and the chat is in memory.

import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../../../shared/components/button/button.tsx'
import { fetchProfile, type Profile } from '../../profile/profile.ts'
import type { Job } from '../jobs.ts'
import type { ChatProps } from './chat-parts.tsx'
import {
  cvOptions,
  emptyChat,
  fakeReply,
  nextId,
  pastedLetter,
  startingCv,
  WRITE_REQUEST,
  type AppliedRecord,
  type CvOption,
  type ChatState,
} from './fake-model.ts'
import { JobPageTabs, type OverviewVariant } from './job-page-tabs.tsx'
import './prototype.css'

// Kept outside React so the chat survives switching tabs and leaving the page (not a reload).
const chats = new Map<string, ChatState>()
const applications = new Map<string, AppliedRecord>()

type ProfileMode = 'yours' | 'none'

export function PrototypeJobPage(props: {
  job: Job
  busy: boolean
  error: string | null
  onBack: () => void
  onDelete: () => void
}) {
  const { job } = props
  const [profile, setProfile] = useState<Profile | null>(null)
  const [mode, setMode] = useState<ProfileMode>('yours')
  const [chat, setChatState] = useState<ChatState>(() => chats.get(job.id) ?? emptyChat(null))
  const [applied, setAppliedState] = useState<AppliedRecord | null>(() => applications.get(job.id) ?? null)
  const [params, setParams] = useSearchParams()
  const overview: OverviewVariant = params.get('overview') === 'A' ? 'A' : 'B'

  const setApplied = (record: AppliedRecord | null) => {
    if (record) applications.set(job.id, record)
    else applications.delete(job.id)
    setAppliedState(record)
  }

  useEffect(() => {
    fetchProfile()
      .then(setProfile)
      .catch(() => setProfile(null))
  }, [])

  // PDFs uploaded on the CV tab in this prototype, newest first. In memory only.
  const [uploaded, setUploaded] = useState<CvOption[]>([])
  const options = [...uploaded, ...(profile ? cvOptions(profile) : [])]

  const setChat = (update: (current: ChatState) => ChatState) =>
    setChatState((current) => {
      const next = update(current)
      chats.set(job.id, next)
      return next
    })

  // The first time a Profile is known, the chat starts on its starting CV.
  useEffect(() => {
    if (profile && !chat.cvVersionId) setChat((c) => ({ ...c, cvVersionId: startingCv(profile) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])

  const cvLabel = options.find((o) => o.versionId === chat.cvVersionId)?.label.replace(' (current)', '') ?? 'your CV'

  const send = (text: string) => {
    const history = chat.messages
    setChat((c) => ({ ...c, thinking: true, messages: [...c.messages, { id: nextId(), role: 'user', text }] }))
    setTimeout(() => {
      const reply = fakeReply(job, cvLabel, history, text)
      setChat((c) => ({ ...c, thinking: false, messages: [...c.messages, reply] }))
    }, 900)
  }

  const chatProps: ChatProps = {
    chat,
    options,
    onSend: send,
    onWrite: () => send(WRITE_REQUEST),
    onChooseCv: (versionId) => {
      const label = options.find((o) => o.versionId === versionId)?.label.replace(' (current)', '') ?? ''
      setChat((c) => ({
        ...c,
        cvVersionId: versionId,
        cvConfirmed: false,
        // Only worth a line in the chat once something has been said with the old CV.
        messages: c.messages.length ? [...c.messages, { id: nextId(), role: 'cv-switch', cvLabel: label }] : c.messages,
      }))
    },
    onUseLetter: (id) => setChat((c) => ({ ...c, chosenLetterId: id })),
    onPasteLetter: (text) =>
      setChat((c) => {
        const letter = pastedLetter(text, cvLabel, c.messages)
        return { ...c, messages: [...c.messages, letter], chosenLetterId: letter.id }
      }),
    onConfirmCv: (confirmed) => setChat((c) => ({ ...c, cvConfirmed: confirmed })),
  }

  const hasProfile = mode === 'yours' && profile?.exists

  const markApplied = () => {
    const letter = chat.messages.find((m) => m.id === chat.chosenLetterId)
    setApplied({
      on: new Date().toISOString().slice(0, 10),
      letter: letter && letter.role === 'letter' ? { ...letter } : null,
      cv: options.find((o) => o.versionId === chat.cvVersionId) ?? null,
    })
  }

  return (
    <>
      <JobPageTabs
        {...props}
        chat={hasProfile ? chatProps : null}
        applied={applied}
        onMarkApplied={markApplied}
        onUpload={(option) => setUploaded((now) => [option, ...now])}
        overview={overview}
      />
      {import.meta.env.DEV && (
        <div className="pjc-bar" role="region" aria-label="Prototype switcher">
          <span className="pjc-bar__label">Prototype</span>
          <Button
            size="sm"
            onClick={() =>
              setParams((p) => {
                p.set('overview', overview === 'A' ? 'B' : 'A')
                return p
              }, { replace: true })
            }
          >
            Overview before Applied: {overview}
          </Button>
          {applied && (
            <Button size="sm" onClick={() => setApplied(null)}>
              Undo Applied
            </Button>
          )}
          <Button size="sm" onClick={() => setMode(mode === 'yours' ? 'none' : 'yours')}>
            Profile: {mode === 'yours' ? 'yours' : 'none'}
          </Button>
          <Button size="sm" onClick={() => setChat(() => emptyChat(profile ? startingCv(profile) : null))}>
            Reset chat
          </Button>
          <span className="pjc-bar__state">
            {chat.messages.length} msgs · {chat.messages.filter((m) => m.role === 'letter').length} letters ·{' '}
            {chat.chosenLetterId ? 'Cover Letter chosen' : 'none chosen'} · {applied ? `Applied ${applied.on}` : 'not applied'}
          </span>
        </div>
      )}
    </>
  )
}
