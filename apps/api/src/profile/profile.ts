/** What the Profile page reads. Dates are calendar days, YYYY-MM-DD. */

export type CvVersion = {
  id: string
  fileName: string
  note: string
  savedAt: string
}

export type Cv = {
  id: string
  name: string
  currentVersionId: string
  /** Oldest first, so a version's number is its position + 1. */
  versions: CvVersion[]
  roleIds: string[]
}

export type TargetRole = {
  id: string
  name: string
  /** In the order the CVs were added to this role. The page decides how to sort them. */
  cvIds: string[]
  /** null while the role has no CV yet. */
  defaultCvId: string | null
}

export type Profile = {
  /** False until the first CV is saved. */
  exists: boolean
  /** The shared "Not on my CV" text. Empty until the user writes something; it can be written before the first CV. */
  notOnMyCv: string
  cvs: Cv[]
  targetRoles: TargetRole[]
}

// Adjustable rules live here, in one place.
export const MAX_PDF_BYTES = 5 * 1024 * 1024
export const MAX_CVS = 10
export const MAX_NOT_ON_MY_CV_CHARS = 10_000
