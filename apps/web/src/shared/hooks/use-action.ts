import { useState } from 'react'

/**
 * The busy / error handling every form and confirm modal repeats.
 * `run` calls the action, keeps `busy` true while it runs, and turns a failure into `error`
 * (the API's own message when there is one). It returns the result, or undefined on failure.
 */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run<T>(action: () => Promise<T>, fallbackMessage: string): Promise<T | undefined> {
    setBusy(true)
    setError(null)
    try {
      return await action()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : fallbackMessage)
      return undefined
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}
