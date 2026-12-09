/** A problem shown next to the thing that caused it. Renders nothing when there is no message. */
export function InlineError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="note error" role="alert">
      {message}
    </p>
  )
}
