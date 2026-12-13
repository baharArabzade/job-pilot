import { failureMessage } from '../../shared/api.ts'

// Same shapes as apps/api/src/profile/profile.ts. The web app keeps its own copy,
// the same way the Jobs feature does, so the two apps stay separate packages.

export type CvVersion = { id: string; fileName: string; note: string; savedAt: string }
export type Cv = {
  id: string
  name: string
  currentVersionId: string
  versions: CvVersion[]
  roleIds: string[]
}
// defaultCvId is null while the role has no CV yet.
export type TargetRole = { id: string; name: string; cvIds: string[]; defaultCvId: string | null }
export type Profile = {
  exists: boolean
  /** The shared "Not on my CV" text. */
  notOnMyCv: string
  cvs: Cv[]
  targetRoles: TargetRole[]
}

/** Mirrors the API limit. The API checks it again; this only saves a round trip. */
export const MAX_PDF_BYTES = 5 * 1024 * 1024
export const MAX_NOT_ON_MY_CV_CHARS = 10_000

/** Every Profile change answers with the refreshed Profile, so the page never has to guess. */
async function requestProfile(url: string, init: RequestInit | undefined, fallbackMessage: string): Promise<Profile> {
  const response = await fetch(url, init)
  if (!response.ok) throw new Error(await failureMessage(response, fallbackMessage))
  return (await response.json()) as Profile
}

function jsonRequest(method: string, body: unknown): RequestInit {
  return { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
}

export function fetchProfile(): Promise<Profile> {
  return requestProfile('/api/profile', undefined, 'The Profile could not be loaded.')
}

/** Saves a new CV. Throws with the API's own message when it refuses. */
export function saveCv(input: { name: string; roles: string[]; file: File; note?: string }): Promise<Profile> {
  const body = new FormData()
  body.set('name', input.name)
  body.set('roles', JSON.stringify(input.roles))
  body.set('note', input.note ?? '')
  body.set('file', input.file)
  return requestProfile('/api/cvs', { method: 'POST', body }, 'The CV could not be saved.')
}

/** Saves a new version of a CV the user already has. It becomes the CV's current version. */
export function addCvVersion(cvId: string, input: { file: File; note?: string }): Promise<Profile> {
  const body = new FormData()
  body.set('note', input.note ?? '')
  body.set('file', input.file)
  return requestProfile(
    `/api/cvs/${encodeURIComponent(cvId)}/versions`,
    { method: 'POST', body },
    'The new version could not be saved.',
  )
}

/** Replaces the "Not on my CV" text. Throws with the API's own message when it refuses. */
export function saveNotOnMyCv(text: string): Promise<Profile> {
  return requestProfile(
    '/api/profile/not-on-my-cv',
    jsonRequest('PUT', { text }),
    'The text could not be saved.',
  )
}

/** Adds a Target Role on its own, with no CV yet. */
export function addRole(name: string): Promise<Profile> {
  return requestProfile('/api/target-roles', jsonRequest('POST', { name }), 'The Target Role could not be added.')
}

/** Changes a Target Role's name. Its CVs and Default CV stay. Throws with the API's own message when it refuses. */
export function renameRole(roleId: string, name: string): Promise<Profile> {
  return requestProfile(
    `/api/target-roles/${encodeURIComponent(roleId)}`,
    jsonRequest('PATCH', { name }),
    'The Target Role could not be renamed.',
  )
}

/** Deletes a Target Role. Its CVs stay. */
export function deleteRole(roleId: string): Promise<Profile> {
  return requestProfile(
    `/api/target-roles/${encodeURIComponent(roleId)}`,
    { method: 'DELETE' },
    'The Target Role could not be deleted.',
  )
}

/** Changes a CV's name. Roles, Default CV and PDFs stay. */
export function renameCv(cvId: string, name: string): Promise<Profile> {
  return requestProfile(`/api/cvs/${encodeURIComponent(cvId)}`, jsonRequest('PATCH', { name }), 'The CV could not be renamed.')
}

/** Deletes a CV for good, with its versions and PDFs. Target Roles stay. */
export function deleteCv(cvId: string): Promise<Profile> {
  return requestProfile(`/api/cvs/${encodeURIComponent(cvId)}`, { method: 'DELETE' }, 'The CV could not be deleted.')
}

/** Makes a CV the Default CV of one Target Role. */
export function makeDefaultCv(roleId: string, cvId: string): Promise<Profile> {
  return requestProfile(
    `/api/target-roles/${encodeURIComponent(roleId)}/default-cv`,
    jsonRequest('PUT', { cvId }),
    'The default CV could not be changed.',
  )
}

/** Where a CV Version's PDF is served. `download` asks for a file download instead of showing it. */
export function pdfUrl(versionId: string, options: { download?: boolean } = {}): string {
  const url = `/api/cv-versions/${encodeURIComponent(versionId)}/pdf`
  return options.download ? `${url}?download=1` : url
}

/** The file to hand to PdfPreview for a CV Version. */
export function pdfFile(version: { id: string; fileName: string }) {
  return {
    name: version.fileName,
    url: pdfUrl(version.id),
  }
}

export function cvCountLabel(count: number): string {
  if (count === 0) return 'No CVs yet'
  return `${count} ${count === 1 ? 'CV' : 'CVs'}`
}

/** The current version of a CV. */
export function currentVersionOf(cv: Cv): CvVersion | undefined {
  return cv.versions.find((version) => version.id === cv.currentVersionId)
}

/** The PDF a Target Role uses unless the user picks another one. */
export function defaultVersionOf(profile: Profile, role: TargetRole): CvVersion | null {
  const cv = profile.cvs.find((candidate) => candidate.id === role.defaultCvId)
  return (cv && currentVersionOf(cv)) ?? null
}

/** "Frontend_CV-2026.pdf" becomes "Frontend CV 2026". */
export function nameFromFile(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
