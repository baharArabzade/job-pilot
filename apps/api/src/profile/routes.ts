import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { MAX_PDF_BYTES } from './profile.ts'
import type { ProfileService } from './service.ts'

// The form carries the PDF plus a few small fields.
const FORM_LIMIT_BYTES = MAX_PDF_BYTES + 512 * 1024

export function profileRoutes(profile: ProfileService) {
  const app = new Hono()

  app.get('/api/profile', async (c) => c.json(await profile.getProfile()))

  app.post(
    '/api/cvs',
    bodyLimit({
      maxSize: FORM_LIMIT_BYTES,
      onError: (c) => c.json({ error: 'That file is too big. The limit is 5 MB.' }, 413),
    }),
    async (c) => {
      const form = await c.req.parseBody().catch(() => null)
      if (!form) return c.json({ error: 'Send the CV as a form with a name and a PDF.' }, 400)

      const file = form['file']
      const result = await profile.addCv({
        name: typeof form['name'] === 'string' ? form['name'] : '',
        roles: parseRoles(form['roles']),
        note: typeof form['note'] === 'string' ? form['note'] : '',
        fileName: file instanceof File ? file.name || 'cv.pdf' : '',
        bytes: file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array(),
      })
      if (!result.ok) return c.json({ error: result.error }, 400)
      return c.json(await profile.getProfile(), 201)
    },
  )

  // A new version of an existing CV: a PDF and an optional note. It becomes the current version.
  app.post(
    '/api/cvs/:cvId/versions',
    bodyLimit({
      maxSize: FORM_LIMIT_BYTES,
      onError: (c) => c.json({ error: 'That file is too big. The limit is 5 MB.' }, 413),
    }),
    async (c) => {
      const form = await c.req.parseBody().catch(() => null)
      if (!form) return c.json({ error: 'Send the version as a form with a PDF.' }, 400)
      const file = form['file']
      const result = await profile.addVersion(c.req.param('cvId'), {
        note: typeof form['note'] === 'string' ? form['note'] : '',
        fileName: file instanceof File ? file.name || 'cv.pdf' : '',
        bytes: file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array(),
      })
      if (!result.ok) return c.json({ error: result.error }, result.notFound ? 404 : 400)
      return c.json(await profile.getProfile(), 201)
    },
  )

  // Changes the CV's name only.
  app.patch('/api/cvs/:cvId', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { name?: unknown } | null
    const result = await profile.renameCv(c.req.param('cvId'), typeof body?.name === 'string' ? body.name : '')
    if (!result.ok) return c.json({ error: result.error }, result.notFound ? 404 : 400)
    return c.json(await profile.getProfile())
  })

  // Deletes the CV with its versions and PDFs. The roles stay.
  app.delete('/api/cvs/:cvId', async (c) => {
    const result = await profile.deleteCv(c.req.param('cvId'))
    if (!result.ok) return c.json({ error: result.error }, 404)
    return c.json(await profile.getProfile())
  })

  // The shared "Not on my CV" text. Replaces the whole text; CVs and roles are not touched.
  app.put('/api/profile/not-on-my-cv', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { text?: unknown } | null
    if (typeof body?.text !== 'string') return c.json({ error: 'Send the text as { "text": "…" }.' }, 400)
    const result = await profile.saveNotOnMyCv(body.text)
    if (!result.ok) return c.json({ error: result.error }, 400)
    return c.json(await profile.getProfile())
  })

  // A Target Role can be added on its own, before it has any CV.
  app.post('/api/target-roles', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { name?: unknown } | null
    const result = await profile.addRole(typeof body?.name === 'string' ? body.name : '')
    if (!result.ok) return c.json({ error: result.error }, 400)
    return c.json(await profile.getProfile(), 201)
  })

  // Changes the role's name only. The CVs on it and its Default CV stay as they are.
  app.patch('/api/target-roles/:roleId', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { name?: unknown } | null
    const result = await profile.renameRole(c.req.param('roleId'), typeof body?.name === 'string' ? body.name : '')
    if (!result.ok) return c.json({ error: result.error }, result.notFound ? 404 : 400)
    return c.json(await profile.getProfile())
  })

  // Removes the role only. The CVs that were on it stay in the Profile.
  app.delete('/api/target-roles/:roleId', async (c) => {
    const result = await profile.deleteRole(c.req.param('roleId'))
    if (!result.ok) return c.json({ error: result.error }, 404)
    return c.json(await profile.getProfile())
  })

  app.put('/api/target-roles/:roleId/default-cv', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { cvId?: unknown } | null
    const cvId = typeof body?.cvId === 'string' ? body.cvId : ''
    const result = await profile.makeDefault(c.req.param('roleId'), cvId)
    if (!result.ok) return c.json({ error: result.error }, 400)
    return c.json(await profile.getProfile())
  })

  // ?download=1 saves the file; without it the browser shows it, which is the Preview.
  app.get('/api/cv-versions/:id/pdf', async (c) => {
    const pdf = await profile.getPdf(c.req.param('id'))
    if (!pdf) return c.json({ error: 'That PDF was not found.' }, 404)
    const disposition = c.req.query('download') ? 'attachment' : 'inline'
    return c.body(pdf.bytes, 200, {
      'content-type': 'application/pdf',
      'content-disposition': contentDisposition(disposition, pdf.fileName),
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, max-age=31536000, immutable',
    })
  })

  return app
}

function parseRoles(value: unknown): string[] {
  if (typeof value !== 'string') return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function contentDisposition(kind: 'inline' | 'attachment', fileName: string): string {
  const plain = fileName.replace(/["\\\r\n]/g, '_')
  return `${kind}; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}
