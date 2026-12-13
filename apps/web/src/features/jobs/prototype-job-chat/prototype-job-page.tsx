// PROTOTYPE (branch prototype/job-page-not-applied, issue #39). Throwaway: never merge to main.
// The Job Page with a Job Chat on the real /jobs/:jobId route. Variant B (tabs) won; A and C were dropped.
// The floating bar at the bottom fakes "no Profile" and resets the chat.
// Jobs and the Profile are read from the real API; the model is fake and the chat is in memory.

import { useEffect, useState } from 'react'
import { Button } from '../../../shared/components/button/button.tsx'
import { fetchProfile, type Profile } from '../../profile/profile.ts'
import type { Job } from '../jobs.ts'
import type { ChatProps } from './chat-parts.tsx'
import { cvOptions, emptyChat, fakeReply, nextId, startingCv, WRITE_REQUEST, type ChatState } from './fake-model.ts'
import { JobPageTabs } from './job-page-tabs.tsx'
import './prototype.css'

// Kept outside React so the chat survives switching tabs and leaving the page (not a reload).
const chats = new Map<string, ChatState>()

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

  useEffect(() => {
    fetchProfile()
      .then(setProfile)
      .catch(() => setProfile(null))
  }, [])

  const options = profile ? cvOptions(profile) : []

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
        // Only worth a line in the chat once something has been said with the old CV.
        messages: c.messages.length ? [...c.messages, { id: nextId(), role: 'cv-switch', cvLabel: label }] : c.messages,
      }))
    },
    onUseLetter: (id) => setChat((c) => ({ ...c, chosenLetterId: id })),
  }

  const hasProfile = mode === 'yours' && profile?.exists

  return (
    <>
      <JobPageTabs {...props} chat={hasProfile ? chatProps : null} />
      {import.meta.env.DEV && (
        <div className="pjc-bar" role="region" aria-label="Prototype switcher">
          <span className="pjc-bar__label">Prototype</span>
          <Button size="sm" onClick={() => setMode(mode === 'yours' ? 'none' : 'yours')}>
            Profile: {mode === 'yours' ? 'yours' : 'none'}
          </Button>
          <Button size="sm" onClick={() => setChat(() => emptyChat(profile ? startingCv(profile) : null))}>
            Reset chat
          </Button>
          <span className="pjc-bar__state">
            {chat.messages.length} msgs · {chat.messages.filter((m) => m.role === 'letter').length} letters ·{' '}
            {chat.chosenLetterId ? 'Cover Letter chosen' : 'none chosen'}
          </span>
        </div>
      )}
    </>
  )
}
