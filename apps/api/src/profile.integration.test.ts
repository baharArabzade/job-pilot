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
import { createProfileService } from './profile/service.ts'

type ProfileBody = {
  exists: boolean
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
  await pool?.query('TRUNCATE cv_target_roles, cv_versions, cvs, target_roles CASCADE')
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
