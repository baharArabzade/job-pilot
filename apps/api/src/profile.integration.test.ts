import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import type { Pool } from 'pg'
import { loadConfig } from './config.ts'
import { migrate } from './db/migrate.ts'
import { createPool } from './db/pool.ts'
import { LocalPdfStore } from './profile/pdf-store.ts'
import { PostgresProfileRepository } from './profile/postgres-repository.ts'
import { profileRoutes } from './profile/routes.ts'
import { MAX_NOT_ON_MY_CV_CHARS } from './profile/profile.ts'
import { createProfileService } from './profile/service.ts'

type ProfileBody = {
  exists: boolean
  notOnMyCv: string
  cvs: { id: string; name: string; roleIds: string[]; currentVersionId: string; versions: { id: string; fileName: string }[] }[]
  targetRoles: { id: string; name: string; cvIds: string[]; defaultCvId: string | null }[]
}

let admin: Pool | undefined
let pool: Pool | undefined
let pdfDir = ''

beforeAll(async () => {
  const config = loadConfig()
  const databaseName = new URL(config.testDatabaseUrl).pathname.replace(/^\//, '')
  if (!/^[a-z_][a-z0-9_]*$/.test(databaseName)) {
    throw new Error(`Unexpected test database name: ${databaseName}`)
  }

  admin = createPool(config.databaseUrl)
  await admin.query('SELECT 1')
  const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName])
  if (existing.rowCount === 0) {
    await admin.query(`CREATE DATABASE ${databaseName}`)
  }

  pool = createPool(config.testDatabaseUrl)
  await migrate(pool)
  pdfDir = await mkdtemp(join(tmpdir(), 'job-pilot-pdfs-'))
})

beforeEach(async () => {
  await pool?.query('TRUNCATE cv_target_roles, cv_versions, cvs, target_roles, profile_notes CASCADE')
})

afterAll(async () => {
  await pool?.end()
  await admin?.end()
  if (pdfDir) await rm(pdfDir, { recursive: true, force: true })
})

/** A fresh app over the same database and folder: what the page sees after a refresh. */
function freshApp() {
  const service = createProfileService(new PostgresProfileRepository(requiredPool()), new LocalPdfStore(pdfDir))
  return profileRoutes(service)
}

function pdfBytes(text = 'hello'): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`%PDF-1.4\n% ${text}\n%%EOF`)
}

function cvForm(fields: { name?: string; roles?: string[]; file?: File | null }): FormData {
  const form = new FormData()
  if (fields.name !== undefined) form.set('name', fields.name)
  form.set('roles', JSON.stringify(fields.roles ?? []))
  const file = fields.file === undefined ? new File([pdfBytes()], 'frontend-flowcv.pdf', { type: 'application/pdf' }) : fields.file
  if (file) form.set('file', file)
  return form
}

async function addCv(app: ReturnType<typeof freshApp>, fields: Parameters<typeof cvForm>[0]) {
  return app.request('/api/cvs', { method: 'POST', body: cvForm(fields) })
}

async function profile(app: ReturnType<typeof freshApp>): Promise<ProfileBody> {
  return (await (await app.request('/api/profile')).json()) as ProfileBody
}

test('there is no Profile until the first CV is saved, and no Target Roles exist that the user did not create', async () => {
  const body = await profile(freshApp())

  expect(body.exists).toBe(false)
  expect(body.cvs).toEqual([])
  expect(body.targetRoles).toEqual([])
})

test('a saved CV is still there after a refresh, with its roles and the CV as the default of each', async () => {
  const saved = await addCv(freshApp(), { name: 'Frontend CV', roles: ['Frontend', 'Full-stack'] })
  expect(saved.status).toBe(201)

  const body = await profile(freshApp())
  expect(body.exists).toBe(true)
  expect(body.cvs).toHaveLength(1)
  const cv = body.cvs[0]!
  expect(cv).toMatchObject({ name: 'Frontend CV' })
  expect(cv.versions).toEqual([expect.objectContaining({ fileName: 'frontend-flowcv.pdf' })])
  expect(cv.currentVersionId).toBe(cv.versions[0]!.id)
  expect(body.targetRoles.map((role) => role.name)).toEqual(['Frontend', 'Full-stack'])
  for (const role of body.targetRoles) {
    expect(role).toMatchObject({ cvIds: [cv.id], defaultCvId: cv.id })
  }
})

test('the PDF of a CV Version comes back as saved, inline for preview and as a file for download', async () => {
  const app = freshApp()
  const bytes = pdfBytes('exact bytes')
  await addCv(app, { name: 'Frontend CV', file: new File([bytes], 'my cv.pdf', { type: 'application/pdf' }) })
  const versionId = (await profile(freshApp())).cvs[0]!.versions[0]!.id

  const inline = await freshApp().request(`/api/cv-versions/${versionId}/pdf`)
  expect(inline.status).toBe(200)
  expect(inline.headers.get('content-type')).toBe('application/pdf')
  expect(inline.headers.get('content-disposition')).toMatch(/^inline/)
  expect(new Uint8Array(await inline.arrayBuffer())).toEqual(bytes)

  const download = await freshApp().request(`/api/cv-versions/${versionId}/pdf?download=1`)
  expect(download.headers.get('content-disposition')).toMatch(/^attachment; filename="my cv.pdf"/)

  expect((await freshApp().request('/api/cv-versions/nope/pdf')).status).toBe(404)
})

test('the last CV added to a Target Role becomes its Default CV, and the earlier CV stays on the role', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Frontend CV', roles: ['Software engineer', 'Frontend'] })
  await addCv(app, { name: 'ML CV', roles: ['Software engineer'] })

  const body = await profile(freshApp())
  const [frontendCv, mlCv] = body.cvs
  const byName = Object.fromEntries(body.targetRoles.map((role) => [role.name, role]))

  expect(byName['Software engineer']).toMatchObject({ cvIds: [frontendCv!.id, mlCv!.id], defaultCvId: mlCv!.id })
  expect(byName['Frontend']).toMatchObject({ cvIds: [frontendCv!.id], defaultCvId: frontendCv!.id })
})

test('a Target Role name is matched without regard to case, so no twin role appears', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Frontend CV', roles: ['Frontend'] })
  await addCv(app, { name: 'Another CV', roles: ['  frontend '] })

  const body = await profile(freshApp())
  expect(body.targetRoles.map((role) => role.name)).toEqual(['Frontend'])
  expect(body.targetRoles[0]!.cvIds).toHaveLength(2)
})

test('a CV may have no Target Role', async () => {
  const app = freshApp()
  expect((await addCv(app, { name: 'Spare CV', roles: [] })).status).toBe(201)

  const body = await profile(freshApp())
  expect(body.cvs).toEqual([expect.objectContaining({ name: 'Spare CV', roleIds: [] })])
  expect(body.targetRoles).toEqual([])
})

test.each([
  ['a missing name', { name: '   ' }, /name/i],
  ['no file', { name: 'X', file: null }, /PDF/],
  ['a file that is not a PDF', { name: 'X', file: new File(['just text'], 'cv.pdf', { type: 'application/pdf' }) }, /PDF/],
  ['a PDF over 5 MB', { name: 'X', file: new File([pdfBytes(), new Uint8Array(5 * 1024 * 1024)], 'big.pdf', { type: 'application/pdf' }) }, /5 MB/],
])('%s is refused with a message, and nothing is saved', async (_label, fields, message) => {
  const response = await addCv(freshApp(), { roles: ['Frontend'], ...fields })

  expect(response.status).toBe(400)
  expect(((await response.json()) as { error: string }).error).toMatch(message)
  const body = await profile(freshApp())
  expect(body.exists).toBe(false)
  expect(body.targetRoles).toEqual([])
})

test('the 11th CV is refused', async () => {
  const app = freshApp()
  for (let n = 1; n <= 10; n++) {
    expect((await addCv(app, { name: `CV ${n}` })).status).toBe(201)
  }

  const response = await addCv(app, { name: 'CV 11' })
  expect(response.status).toBe(400)
  expect(((await response.json()) as { error: string }).error).toMatch(/10 CVs/)
})

async function makeDefault(app: ReturnType<typeof freshApp>, roleId: string, cvId: unknown) {
  return app.request(`/api/target-roles/${roleId}/default-cv`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ cvId }),
  })
}

test('"Make default" changes the Default CV of one Target Role and no other', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Frontend CV', roles: ['Frontend Engineer', 'ML Engineer'] })
  await addCv(app, { name: 'Frontend v2', roles: ['Frontend Engineer'] })
  const before = await profile(app)
  const frontend = before.targetRoles.find((role) => role.name === 'Frontend Engineer')!
  const ml = before.targetRoles.find((role) => role.name === 'ML Engineer')!
  const first = before.cvs.find((cv) => cv.name === 'Frontend CV')!
  expect(frontend.defaultCvId).not.toBe(first.id)

  const response = await makeDefault(app, frontend.id, first.id)
  expect(response.status).toBe(200)

  // A new app over the same database: the choice was saved, not just returned.
  const after = await profile(freshApp())
  expect(after.targetRoles.find((role) => role.id === frontend.id)?.defaultCvId).toBe(first.id)
  expect(after.targetRoles.find((role) => role.id === ml.id)?.defaultCvId).toBe(ml.defaultCvId)
})

test('"Make default" refuses a CV that is not on the Target Role', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Frontend CV', roles: ['Frontend Engineer'] })
  await addCv(app, { name: 'ML CV', roles: ['ML Engineer'] })
  const before = await profile(app)
  const frontend = before.targetRoles.find((role) => role.name === 'Frontend Engineer')!
  const mlCv = before.cvs.find((cv) => cv.name === 'ML CV')!

  const response = await makeDefault(app, frontend.id, mlCv.id)
  expect(response.status).toBe(400)
  expect(((await response.json()) as { error: string }).error).toBe('That CV is not on this Target Role.')
  expect((await profile(freshApp())).targetRoles.find((role) => role.id === frontend.id)?.defaultCvId).toBe(
    frontend.defaultCvId,
  )

  expect((await makeDefault(app, frontend.id, undefined)).status).toBe(400)
})

async function addRole(app: ReturnType<typeof freshApp>, name: unknown) {
  return app.request('/api/target-roles', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

test('a Target Role can be added with no CV yet, and it is still there after a refresh', async () => {
  const app = freshApp()
  const response = await addRole(app, '  Backend   Engineer ')
  expect(response.status).toBe(201)

  const body = await profile(freshApp())
  expect(body.targetRoles).toEqual([
    expect.objectContaining({ name: 'Backend Engineer', cvIds: [], defaultCvId: null }),
  ])
  // Roles alone do not make a Profile: that needs a CV.
  expect(body.exists).toBe(false)
})

test('the first CV added to a role that had none becomes its Default CV', async () => {
  const app = freshApp()
  await addRole(app, 'Backend Engineer')
  await addCv(app, { name: 'Backend CV', roles: ['backend engineer'] })

  const body = await profile(freshApp())
  expect(body.targetRoles).toHaveLength(1)
  expect(body.targetRoles[0]).toMatchObject({ name: 'Backend Engineer', defaultCvId: body.cvs[0]!.id })
})

test('a role that already exists is refused, whatever its case, and a blank name is refused', async () => {
  const app = freshApp()
  await addRole(app, 'Backend Engineer')

  const twin = await addRole(app, 'BACKEND engineer')
  expect(twin.status).toBe(400)
  expect(((await twin.json()) as { error: string }).error).toBe('"BACKEND engineer" is already a Target Role.')

  const blank = await addRole(app, '   ')
  expect(blank.status).toBe(400)
  expect(((await blank.json()) as { error: string }).error).toBe('Give the Target Role a name.')
  expect((await addRole(app, 42)).status).toBe(400)

  expect((await profile(freshApp())).targetRoles).toHaveLength(1)
})

async function deleteRole(app: ReturnType<typeof freshApp>, roleId: string) {
  return app.request(`/api/target-roles/${roleId}`, { method: 'DELETE' })
}

test('deleting a Target Role removes the role only: its CVs stay, and other roles keep their defaults', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Shared CV', roles: ['Frontend', 'ML'] })
  await addCv(app, { name: 'Frontend only', roles: ['Frontend'] })
  const before = await profile(app)
  const frontend = before.targetRoles.find((role) => role.name === 'Frontend')!
  const ml = before.targetRoles.find((role) => role.name === 'ML')!

  const response = await deleteRole(app, frontend.id)
  expect(response.status).toBe(200)

  const after = await profile(freshApp())
  expect(after.targetRoles.map((role) => role.name)).toEqual(['ML'])
  expect(after.targetRoles[0]).toMatchObject({ id: ml.id, defaultCvId: ml.defaultCvId })
  // Both CVs are still there, now without the deleted role.
  expect(after.cvs.map((cv) => cv.name)).toEqual(['Shared CV', 'Frontend only'])
  expect(after.cvs.find((cv) => cv.name === 'Frontend only')?.roleIds).toEqual([])
  expect(after.cvs.find((cv) => cv.name === 'Shared CV')?.roleIds).toEqual([ml.id])
})

test('deleting a Target Role that does not exist says so', async () => {
  const response = await deleteRole(freshApp(), 'nope')
  expect(response.status).toBe(404)
  expect(((await response.json()) as { error: string }).error).toBe('That Target Role was not found.')
})

function requiredPool(): Pool {
  if (!pool) throw new Error('PostgreSQL is not ready for tests')
  return pool
}

// ---- "Not on my CV": one shared free-text box on the Profile ----

async function saveNotes(app: ReturnType<typeof freshApp>, body: unknown) {
  return app.request('/api/profile/not-on-my-cv', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('"Not on my CV" starts empty', async () => {
  expect((await profile(freshApp())).notOnMyCv).toBe('')
})

test('saved "Not on my CV" text is still there after a refresh, and the save returns the refreshed Profile', async () => {
  const saved = await saveNotes(freshApp(), { text: 'Volunteer mentor.\nSpeaks Persian and Dutch.' })
  expect(saved.status).toBe(200)
  expect(((await saved.json()) as ProfileBody).notOnMyCv).toBe('Volunteer mentor.\nSpeaks Persian and Dutch.')

  expect((await profile(freshApp())).notOnMyCv).toBe('Volunteer mentor.\nSpeaks Persian and Dutch.')
})

test('saving again replaces the text, and saving nothing clears it', async () => {
  await saveNotes(freshApp(), { text: 'first' })
  await saveNotes(freshApp(), { text: 'second' })
  expect((await profile(freshApp())).notOnMyCv).toBe('second')

  await saveNotes(freshApp(), { text: '   ' })
  expect((await profile(freshApp())).notOnMyCv).toBe('')
})

test('"Not on my CV" survives adding a CV, and adding a CV does not need it', async () => {
  await saveNotes(freshApp(), { text: 'Open-source maintainer.' })
  await addCv(freshApp(), { name: 'Frontend CV', roles: ['Frontend'] })
  await addCv(freshApp(), { name: 'ML CV', roles: ['Frontend'] })

  const body = await profile(freshApp())
  expect(body.cvs).toHaveLength(2)
  expect(body.notOnMyCv).toBe('Open-source maintainer.')
})

test('the text can be saved before the first CV, and that does not create a Profile', async () => {
  await saveNotes(freshApp(), { text: 'Written first.' })
  const body = await profile(freshApp())
  expect(body.exists).toBe(false)
  expect(body.notOnMyCv).toBe('Written first.')
})

test('text over the limit is refused with a message, and the earlier text is kept', async () => {
  await saveNotes(freshApp(), { text: 'keep me' })
  const tooLong = await saveNotes(freshApp(), { text: 'x'.repeat(MAX_NOT_ON_MY_CV_CHARS + 1) })

  expect(tooLong.status).toBe(400)
  expect(((await tooLong.json()) as { error: string }).error).toBe(
    `That is too long. The limit is ${MAX_NOT_ON_MY_CV_CHARS.toLocaleString('en')} characters.`,
  )
  expect((await profile(freshApp())).notOnMyCv).toBe('keep me')
})

test('a request without text is refused', async () => {
  const response = await saveNotes(freshApp(), { nope: 1 })
  expect(response.status).toBe(400)
  expect(((await response.json()) as { error: string }).error).toBe('Send the text as { "text": "…" }.')
})

// ---- Renaming a Target Role ----

async function renameRole(app: ReturnType<typeof freshApp>, roleId: string, name: unknown) {
  return app.request(`/api/target-roles/${roleId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

test('renaming a Target Role keeps its CVs and its Default CV, and survives a refresh', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Frontend CV', roles: ['Frontend'] })
  await addCv(app, { name: 'ML CV', roles: ['Frontend'] })
  const before = (await profile(freshApp())).targetRoles[0]!

  const response = await renameRole(freshApp(), before.id, '  Frontend   Engineer ')
  expect(response.status).toBe(200)
  expect(((await response.json()) as ProfileBody).targetRoles[0]!.name).toBe('Frontend Engineer')

  const after = (await profile(freshApp())).targetRoles[0]!
  expect(after).toEqual({ ...before, name: 'Frontend Engineer' })
})

test('a role can be renamed to a different spelling of its own name', async () => {
  const app = freshApp()
  await app.request('/api/target-roles', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'frontend' }),
  })
  const role = (await profile(freshApp())).targetRoles[0]!

  expect((await renameRole(freshApp(), role.id, 'Frontend')).status).toBe(200)
  expect((await profile(freshApp())).targetRoles[0]!.name).toBe('Frontend')
})

test('renaming to the name of another role is refused, in any case, and nothing changes', async () => {
  const app = freshApp()
  await addCv(app, { name: 'A', roles: ['Frontend', 'Backend'] })
  const [frontend] = (await profile(freshApp())).targetRoles

  const response = await renameRole(freshApp(), frontend!.id, 'backend')
  expect(response.status).toBe(400)
  expect(((await response.json()) as { error: string }).error).toBe('"backend" is already a Target Role.')
  expect((await profile(freshApp())).targetRoles.map((role) => role.name)).toEqual(['Frontend', 'Backend'])
})

test('a blank name, a missing name and an unknown role are refused with a message', async () => {
  const app = freshApp()
  await addCv(app, { name: 'A', roles: ['Frontend'] })
  const role = (await profile(freshApp())).targetRoles[0]!

  const blank = await renameRole(freshApp(), role.id, '   ')
  expect(blank.status).toBe(400)
  expect(((await blank.json()) as { error: string }).error).toBe('Give the Target Role a name.')

  expect((await renameRole(freshApp(), role.id, 42)).status).toBe(400)

  const unknown = await renameRole(freshApp(), 'nope', 'Whatever')
  expect(unknown.status).toBe(404)
  expect(((await unknown.json()) as { error: string }).error).toBe('That Target Role was not found.')
  expect((await profile(freshApp())).targetRoles[0]!.name).toBe('Frontend')
})

// ---- Renaming and deleting a CV ----

async function renameCv(app: ReturnType<typeof freshApp>, cvId: string, name: unknown) {
  return app.request(`/api/cvs/${cvId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

async function deleteCv(app: ReturnType<typeof freshApp>, cvId: string) {
  return app.request(`/api/cvs/${cvId}`, { method: 'DELETE' })
}

test('renaming a CV changes only its name: roles, Default CV and PDF stay, and it survives a refresh', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Old name', roles: ['Frontend'] })
  const before = await profile(app)
  const cv = before.cvs[0]!

  const response = await renameCv(freshApp(), cv.id, '  New   name ')
  expect(response.status).toBe(200)
  expect(((await response.json()) as ProfileBody).cvs[0]!.name).toBe('New name')

  const after = await profile(freshApp())
  expect(after.cvs[0]).toMatchObject({ id: cv.id, name: 'New name', roleIds: cv.roleIds, currentVersionId: cv.currentVersionId })
  expect(after.targetRoles[0]!.defaultCvId).toBe(cv.id)
  expect((await freshApp().request(`/api/cv-versions/${cv.currentVersionId}/pdf`)).status).toBe(200)
})

test('a blank name, a missing name and an unknown CV are refused with a message', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Keep me', roles: [] })
  const cv = (await profile(app)).cvs[0]!

  const blank = await renameCv(app, cv.id, '   ')
  expect(blank.status).toBe(400)
  expect(((await blank.json()) as { error: string }).error).toBe('Give the CV a name.')
  expect((await renameCv(app, cv.id, undefined)).status).toBe(400)

  const unknown = await renameCv(app, 'nope', 'Whatever')
  expect(unknown.status).toBe(404)
  expect(((await unknown.json()) as { error: string }).error).toBe('That CV was not found.')

  expect((await profile(freshApp())).cvs[0]!.name).toBe('Keep me')
})

test('deleting a CV removes it, its versions and its PDF, and leaves the roles and the other CVs alone', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Keep', roles: ['Frontend', 'ML'] })
  await addCv(app, { name: 'Remove', roles: ['ML'] })
  const before = await profile(app)
  const remove = before.cvs.find((cv) => cv.name === 'Remove')!
  expect((await app.request(`/api/cv-versions/${remove.currentVersionId}/pdf`)).status).toBe(200)

  const response = await deleteCv(freshApp(), remove.id)
  expect(response.status).toBe(200)

  const after = await profile(freshApp())
  expect(after.cvs.map((cv) => cv.name)).toEqual(['Keep'])
  // Roles stay, even a role that would be left with no CV.
  expect(after.targetRoles.map((role) => role.name)).toEqual(['Frontend', 'ML'])
  expect((await freshApp().request(`/api/cv-versions/${remove.currentVersionId}/pdf`)).status).toBe(404)
})

test('deleting the Default CV of a role hands the role to its newest remaining CV; other roles are not touched', async () => {
  const app = freshApp()
  await addCv(app, { name: 'First', roles: ['Frontend'] })
  await addCv(app, { name: 'Second', roles: ['Frontend'] })
  await addCv(app, { name: 'Third', roles: ['Frontend', 'ML'] }) // default of both roles
  const before = await profile(app)
  const id = (name: string) => before.cvs.find((cv) => cv.name === name)!.id
  const frontend = before.targetRoles.find((role) => role.name === 'Frontend')!
  expect(frontend.defaultCvId).toBe(id('Third'))

  await deleteCv(app, id('Third'))

  const after = await profile(freshApp())
  const afterFrontend = after.targetRoles.find((role) => role.name === 'Frontend')!
  const afterMl = after.targetRoles.find((role) => role.name === 'ML')!
  expect(afterFrontend.defaultCvId).toBe(id('Second'))
  // ML had only that CV: it stays as a role with no CV and no default.
  expect(afterMl).toMatchObject({ cvIds: [], defaultCvId: null })
})

test('deleting a CV that is not the Default CV leaves the Default CV as it was', async () => {
  const app = freshApp()
  await addCv(app, { name: 'Older', roles: ['Frontend'] })
  await addCv(app, { name: 'Newer', roles: ['Frontend'] })
  const before = await profile(app)
  const older = before.cvs.find((cv) => cv.name === 'Older')!
  const newer = before.cvs.find((cv) => cv.name === 'Newer')!

  await deleteCv(app, older.id)

  expect((await profile(freshApp())).targetRoles[0]!.defaultCvId).toBe(newer.id)
})

test('deleting a CV that does not exist says so', async () => {
  const response = await deleteCv(freshApp(), 'nope')
  expect(response.status).toBe(404)
  expect(((await response.json()) as { error: string }).error).toBe('That CV was not found.')
})

test('a new version of an existing CV becomes its current version; the earlier one stays', async () => {
  await addCv(freshApp(), { name: 'Frontend CV' })
  const before = (await profile(freshApp())).cvs[0]!

  const form = new FormData()
  form.set('note', 'Tweaked for Northwind')
  form.set('file', new File([pdfBytes('v2')], 'frontend-v2.pdf', { type: 'application/pdf' }))
  const response = await freshApp().request(`/api/cvs/${before.id}/versions`, { method: 'POST', body: form })
  expect(response.status).toBe(201)

  const cv = (await profile(freshApp())).cvs[0]!
  expect(cv.versions.map((v) => v.fileName)).toEqual(['frontend-flowcv.pdf', 'frontend-v2.pdf'])
  expect(cv.currentVersionId).toBe(cv.versions[1]!.id)

  const missing = await freshApp().request('/api/cvs/nope/versions', { method: 'POST', body: form })
  expect(missing.status).toBe(404)
})
