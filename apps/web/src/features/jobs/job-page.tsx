import { useEffect, useState } from 'react'
import { addCvVersion, fetchProfile, saveCv, type Profile } from '../profile/profile.ts'
import type { ChatProps } from './job-page/chat-parts.tsx'
import type { CvUpload } from './job-page/cv-tab.tsx'
import { api, cvOptions, lettersOf, startingCv, WRITE_REQUEST, type JobChat } from './job-page/job-chat.ts'
import { JobPageTabs } from './job-page/job-page-tabs.tsx'
import './job-page/job-page.css'
import type { Job } from './jobs.ts'

/**
 * One Job: the ad, the CV and Cover Letter to send with it, and whether it was Applied.
 * The Job Chat and the Profile come from the API; every change answers with the whole chat,
 * which simply replaces what the page had.
 */
export function JobPage(props: { job: Job; busy: boolean; error: string | null; onBack: () => void; onDelete: () => void }) {
  const { job } = props
  const [profile, setProfile] = useState<Profile | null>(null)
  const [chat, setChat] = useState<JobChat | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [thinking, setThinking] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  useEffect(() => {
    let current = true
    Promise.all([fetchProfile(), api.fetch(job.id)])
      .then(([p, c]) => {
        if (!current) return
        setProfile(p)
        setChat(c)
      })
      .catch((failure: unknown) => {
        if (current) setLoadError(failure instanceof Error ? failure.message : 'This Job could not be loaded.')
      })
    return () => {
      current = false
    }
  }, [job.id])

  /** Runs a change and shows its error, if any, under the title. Resolves to whether it worked. */
  const run = async (change: () => Promise<JobChat>): Promise<boolean> => {
    setActionError(null)
    try {
      setChat(await change())
      return true
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'That did not work. Try again.')
      return false
    }
  }

  const options = profile ? cvOptions(profile) : []
  const cvVersionId = chat?.cvVersionId ?? (profile ? startingCv(profile) : null)
  const cvShort = (versionId: string | null) =>
    options.find((o) => o.versionId === versionId)?.short ?? 'a deleted CV'

  const send = async (text: string) => {
    setThinking(true)
    setPending(text)
    setFailed(null)
    try {
      setChat(await api.send(job.id, text, cvVersionId))
      setPending(null)
    } catch (failure) {
      // The message stays on screen with "Try again"; nothing was saved.
      setFailed(failure instanceof Error ? failure.message : 'The AI could not answer. Try again.')
    } finally {
      setThinking(false)
    }
  }

  const upload = async ({ file, cvId, name, note }: CvUpload): Promise<string> => {
    const before = new Set(profile?.cvs.map((cv) => cv.id))
    const next = cvId ? await addCvVersion(cvId, { file, note }) : await saveCv({ name, roles: [], file, note })
    setProfile(next)
    const saved = cvId ? next.cvs.find((cv) => cv.id === cvId) : next.cvs.find((cv) => !before.has(cv.id))
    if (!saved) throw new Error('The CV was saved, but could not be found. Reload the page.')
    await run(() => api.chooseCv(job.id, saved.currentVersionId, true))
    return saved.currentVersionId
  }

  const chatProps: ChatProps | null =
    chat && profile?.exists
      ? {
          chat,
          options,
          cvVersionId,
          letters: lettersOf(chat, cvShort),
          cvShort,
          thinking,
          pending,
          failed,
          onSend: (text) => void send(text),
          onWrite: () => void send(WRITE_REQUEST),
          onRetry: () => pending && void send(pending),
          onChooseCv: (versionId) => void run(() => api.chooseCv(job.id, versionId)),
          onConfirmCv: (versionId) => void run(() => api.chooseCv(job.id, versionId, true)),
          onPasteLetter: (text) => run(() => api.pasteLetter(job.id, text)),
          onUseLetter: (id) => void run(() => api.useLetter(job.id, id)),
        }
      : null

  return (
    <JobPageTabs
      {...props}
      error={props.error ?? loadError ?? actionError}
      chat={chatProps}
      loading={!chat && !loadError}
      application={chat?.application ?? null}
      marking={marking}
      onMarkApplied={async () => {
        setMarking(true)
        await run(() => api.markApplied(job.id))
        setMarking(false)
      }}
      onUndoApplied={() => void run(() => api.undoApplied(job.id))}
      onUpload={upload}
    />
  )
}
