import { randomUUID } from 'node:crypto'
import type { PdfStore } from './pdf-store.ts'
import { MAX_CVS, MAX_NOT_ON_MY_CV_CHARS, MAX_PDF_BYTES, type Profile } from './profile.ts'
import type { ProfileRepository } from './repository.ts'

export type AddCvInput = {
  name: string
  /** Target Role names. Ones that do not exist yet are created. */
  roles: string[]
  fileName: string
  bytes: Uint8Array
  note?: string
}

export type AddCvResult = { ok: true } | { ok: false; error: string }

export type StoredPdf = { bytes: Uint8Array<ArrayBuffer>; fileName: string }

/**
 * The Profile rules, with no HTTP in it. The routes call this; so can anything else
 * later. Each rule that can be adjusted is a named value in profile.ts.
 */
export type ProfileService = ReturnType<typeof createProfileService>

export function createProfileService(repository: ProfileRepository, store: PdfStore) {
  return {
    async getProfile(): Promise<Profile> {
      const { cvs, targetRoles } = await repository.read()
      return {
        exists: cvs.length > 0,
        notOnMyCv: await repository.readNotOnMyCv(),
        cvs,
        targetRoles,
      }
    },

    async addCv(input: AddCvInput): Promise<AddCvResult> {
      const name = input.name.trim()
      if (!name) return { ok: false, error: 'Give the CV a name.' }
      const problem = checkPdf(input.fileName, input.bytes)
      if (problem) return { ok: false, error: problem }
      if ((await repository.countCvs()) >= MAX_CVS) {
        return { ok: false, error: `You can have up to ${MAX_CVS} CVs. Archive one to add another.` }
      }

      const cvId = randomUUID()
      const versionId = randomUUID()
      // File first, then the database row: a row must never point at a file that is not there.
      // If the database fails, the file is removed again.
      await store.put(versionId, input.bytes)
      try {
        await repository.addCv({
          cvId,
          versionId,
          name,
          fileName: input.fileName,
          note: (input.note ?? '').trim(),
          roleNames: cleanRoleNames(input.roles),
        })
      } catch (error) {
        await store.delete(versionId)
        throw error
      }
      return { ok: true }
    },

    /** A new PDF for a CV the user already has, e.g. one tweaked for a Job. It becomes the current version. */
    async addVersion(
      cvId: string,
      input: { fileName: string; bytes: Uint8Array; note?: string },
    ): Promise<AddCvResult & { notFound?: boolean }> {
      const problem = checkPdf(input.fileName, input.bytes)
      if (problem) return { ok: false, error: problem }
      const versionId = randomUUID()
      // File first, then the row, as in addCv.
      await store.put(versionId, input.bytes)
      try {
        const added = await repository.addVersion(cvId, {
          id: versionId,
          fileName: input.fileName,
          note: (input.note ?? '').trim(),
        })
        if (!added) {
          await store.delete(versionId)
          return { ok: false, error: 'That CV was not found.', notFound: true }
        }
      } catch (error) {
        await store.delete(versionId)
        throw error
      }
      return { ok: true }
    },

    /** Only the name changes: roles, Default CV, versions and PDFs stay. */
    async renameCv(cvId: string, rawName: string): Promise<AddCvResult & { notFound?: boolean }> {
      const name = rawName.trim().replace(/\s+/g, ' ')
      if (!name) return { ok: false, error: 'Give the CV a name.' }
      const renamed = await repository.renameCv(cvId, name)
      return renamed ? { ok: true } : { ok: false, error: 'That CV was not found.', notFound: true }
    },

    /** Removes the CV for good, with every version and PDF. Roles stay; see the repository for Default CVs. */
    async deleteCv(cvId: string): Promise<AddCvResult> {
      const versionIds = await repository.deleteCv(cvId)
      if (!versionIds) return { ok: false, error: 'That CV was not found.' }
      // Database first, files after: a row must never point at a missing file, while a leftover
      // file with no row is harmless.
      await Promise.all(versionIds.map((id) => store.delete(id)))
      return { ok: true }
    },

    async addRole(rawName: string): Promise<AddCvResult> {
      const name = cleanRoleNames([rawName])[0]
      if (!name) return { ok: false, error: 'Give the Target Role a name.' }
      const created = await repository.addRole(randomUUID(), name)
      return created ? { ok: true } : { ok: false, error: `"${name}" is already a Target Role.` }
    },

    /** Same name rules as adding a role. Only the name changes: CVs and the Default CV stay. */
    async renameRole(roleId: string, rawName: string): Promise<AddCvResult & { notFound?: boolean }> {
      const name = cleanRoleNames([rawName])[0]
      if (!name) return { ok: false, error: 'Give the Target Role a name.' }
      const outcome = await repository.renameRole(roleId, name)
      if (outcome === 'taken') return { ok: false, error: `"${name}" is already a Target Role.` }
      if (outcome === 'not-found') return { ok: false, error: 'That Target Role was not found.', notFound: true }
      return { ok: true }
    },

    async deleteRole(roleId: string): Promise<AddCvResult> {
      const deleted = await repository.deleteRole(roleId)
      return deleted ? { ok: true } : { ok: false, error: 'That Target Role was not found.' }
    },

    async makeDefault(roleId: string, cvId: string): Promise<AddCvResult> {
      if (!cvId) return { ok: false, error: 'Choose a CV.' }
      const done = await repository.setDefault(roleId, cvId)
      return done ? { ok: true } : { ok: false, error: 'That CV is not on this Target Role.' }
    },

    /** Replaces the "Not on my CV" text. Blank text clears it; too much text is refused and the old text stays. */
    async saveNotOnMyCv(text: string): Promise<AddCvResult> {
      const clean = text.trim()
      if (clean.length > MAX_NOT_ON_MY_CV_CHARS) {
        return { ok: false, error: `That is too long. The limit is ${MAX_NOT_ON_MY_CV_CHARS.toLocaleString('en')} characters.` }
      }
      await repository.saveNotOnMyCv(clean)
      return { ok: true }
    },

    async getPdf(versionId: string): Promise<StoredPdf | null> {
      const version = await repository.findVersion(versionId)
      if (!version) return null
      const bytes = await store.get(version.id)
      return bytes ? { bytes, fileName: version.fileName } : null
    },
  }
}

/** Why this file cannot be saved as a CV Version, or null when it can. */
function checkPdf(fileName: string, bytes: Uint8Array): string | null {
  if (bytes.length === 0) return 'Choose a PDF file.'
  if (!looksLikePdf(bytes)) return `"${fileName}" is not a PDF. Only PDF files are accepted.`
  if (bytes.length > MAX_PDF_BYTES) return `"${fileName}" is ${megabytes(bytes.length)}. The limit is 5 MB.`
  return null
}

/** A real PDF starts with "%PDF-". The file name and the browser's type can both be wrong. */
function looksLikePdf(bytes: Uint8Array): boolean {
  return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
}

function megabytes(size: number): string {
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

/** Trim, collapse spaces, and drop duplicates that differ only by case. Keeps the first spelling. */
function cleanRoleNames(names: string[]): string[] {
  const seen = new Set<string>()
  const clean: string[] = []
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, ' ')
    if (!name || seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    clean.push(name)
  }
  return clean
}
