import { Hint } from '../hint/hint.tsx'

/** A problem shown next to the thing that caused it. Renders nothing when there is no message. */
export function InlineError({ message }: { message: string | null }) {
  if (!message) return null
  return <Hint tone="error">{message}</Hint>
}
