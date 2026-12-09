/**
 * The message to show when the API refused a request: its own `{ error }` text when it sent one,
 * otherwise `fallback`. Every feature's API calls use this instead of parsing errors themselves.
 */
export async function failureMessage(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === 'string' ? body.error : fallback
}
