/**
 * A Job as the main page stores it.
 * id addresses this row only. It is not a key for the same posting on another Job Source.
 * postedAt is a calendar day, YYYY-MM-DD, or null when the source did not say.
 */
export type Job = {
  id: string
  title: string
  company: string
  location: string | null
  url: string
  source: string
  description: string
  postedAt: string | null
}
