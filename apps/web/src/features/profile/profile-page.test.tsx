import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ProfilePage } from './profile-page.tsx'
import type { Profile } from './profile.ts'

const version = (id: string, fileName: string) => ({ id, fileName, note: '', savedAt: '2026-12-01' })

const profile: Profile = {
  exists: true,
  notOnMyCv: '',
  cvs: [
    { id: 'cv-fe', name: 'Frontend CV', currentVersionId: 'v-fe', versions: [version('v-fe', 'frontend.pdf')], roleIds: ['r-fe'] },
    { id: 'cv-ml', name: 'ML CV', currentVersionId: 'v-ml', versions: [version('v-ml', 'ml.pdf')], roleIds: ['r-fe', 'r-ml'] },
  ],
  targetRoles: [
    { id: 'r-fe', name: 'Frontend Engineer', cvIds: ['cv-fe', 'cv-ml'], defaultCvId: 'cv-ml' },
    { id: 'r-ml', name: 'ML Engineer', cvIds: ['cv-ml'], defaultCvId: 'cv-ml' },
  ],
}

const emptyProfile: Profile = {
  exists: false,
  notOnMyCv: '',
  cvs: [],
  targetRoles: [],
}

beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:picked', revokeObjectURL: () => {} }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function stubProfile(first: Profile, saved?: Profile) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'POST' ? saved : first),
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

test('lists Target Roles with a quiet CV count', async () => {
  stubProfile(profile)
  render(<ProfilePage />)

  const frontend = (await screen.findByRole('heading', { name: 'Frontend Engineer' })).closest('.ds-row') as HTMLElement
  expect(within(frontend).getByText('2 CVs')).toBeInTheDocument()
  const ml = screen.getByRole('heading', { name: 'ML Engineer' }).closest('.ds-row') as HTMLElement
  expect(within(ml).getByText('1 CV')).toBeInTheDocument()
})

test('the CVs are listed in their own section, with the roles each is for', async () => {
  stubProfile({
    ...profile,
    cvs: [...profile.cvs, { id: 'cv-x', name: 'Loose CV', currentVersionId: 'v-x', versions: [version('v-x', 'x.pdf')], roleIds: [] }],
  })
  render(<ProfilePage />)

  const frontend = (await screen.findByRole('heading', { name: 'Frontend CV' })).closest('.ds-row') as HTMLElement
  expect(within(frontend).getByText(/Frontend Engineer · saved 2026-12-01/)).toBeInTheDocument()
  const ml = screen.getByRole('heading', { name: 'ML CV' }).closest('.ds-row') as HTMLElement
  expect(within(ml).getByText(/Frontend Engineer, ML Engineer/)).toBeInTheDocument()
  const loose = screen.getByRole('heading', { name: 'Loose CV' }).closest('.ds-row') as HTMLElement
  expect(within(loose).getByText(/No role yet/)).toBeInTheDocument()

  fireEvent.click(within(loose).getByRole('button', { name: 'Preview' }))
  const dialog = screen.getByRole('dialog', { name: 'Preview of Loose CV' })
  expect(within(dialog).getByTitle('Preview of x.pdf')).toHaveAttribute('src', '/api/cv-versions/v-x/pdf')
})

test('each section has its own add button and its own empty message', async () => {
  stubProfile(emptyProfile)
  render(<ProfilePage />)

  expect(await screen.findByText(/No Target Roles yet/)).toBeInTheDocument()
  expect(screen.getByText(/No CVs yet/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add role' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add CV' })).toBeInTheDocument()
})

test('"Preview the default CV" opens a bare modal with only the role\'s default PDF', async () => {
  stubProfile(profile)
  render(<ProfilePage />)

  const frontend = (await screen.findByRole('heading', { name: 'Frontend Engineer' })).closest('.ds-row') as HTMLElement
  fireEvent.click(within(frontend).getByRole('button', { name: 'Preview the default CV' }))

  const dialog = screen.getByRole('dialog', { name: 'Default CV for Frontend Engineer' })
  // The default is the CV added last (ML CV), not the first one.
  expect(within(dialog).getByTitle('Preview of ml.pdf')).toHaveAttribute('src', '/api/cv-versions/v-ml/pdf')
  // Bare: a close button and the PDF, no title and no other controls (the viewer has its own download).
  expect(within(dialog).queryByRole('link', { name: 'Download' })).not.toBeInTheDocument()
  expect(within(dialog).getAllByRole('button')).toHaveLength(1)

  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('no Profile yet: the first CV is added with a suggested role and the Profile appears', async () => {
  const saved: Profile = {
    exists: true,
    notOnMyCv: '',
      cvs: [{ id: 'cv-1', name: 'Frontend CV', currentVersionId: 'v-1', versions: [version('v-1', 'cv.pdf')], roleIds: ['r-1'] }],
    targetRoles: [{ id: 'r-1', name: 'Frontend Engineer', cvIds: ['cv-1'], defaultCvId: 'cv-1' }],
  }
  const fetchMock = stubProfile(emptyProfile, saved)
  render(<ProfilePage />)

  expect(await screen.findByText(/No Target Roles yet/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Add CV' }))

  const dialog = screen.getByRole('dialog', { name: 'Add a CV' })
  expect(within(dialog).getByRole('button', { name: 'Save CV' })).toBeDisabled()

  fireEvent.change(within(dialog).getByLabelText('CV name'), { target: { value: 'Frontend CV' } })
  const pdf = new File(['%PDF-1.4 hi'], 'cv.pdf', { type: 'application/pdf' })
  fireEvent.change(within(dialog).getByLabelText('CV PDF file'), { target: { files: [pdf] } })
  expect(within(dialog).queryByRole('link', { name: 'Download' })).not.toBeInTheDocument()
  // No role is built in: the first one is typed, and then it is ticked.
  expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument()
  fireEvent.change(within(dialog).getByLabelText('Another role'), { target: { value: 'Frontend Engineer' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add role' }))
  expect(within(dialog).getByLabelText('Frontend Engineer')).toBeChecked()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save CV' }))

  expect(await screen.findByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
  const body = post?.[1]?.body as FormData
  expect(post?.[0]).toBe('/api/cvs')
  expect(body.get('name')).toBe('Frontend CV')
  expect(body.get('roles')).toBe('["Frontend Engineer"]')
  expect((body.get('file') as File).name).toBe('cv.pdf')
})

test('a file that is not a PDF is refused before anything is sent', async () => {
  const fetchMock = stubProfile(emptyProfile)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add CV' }))

  const dialog = screen.getByRole('dialog', { name: 'Add a CV' })
  const notPdf = new File(['hello'], 'notes.txt', { type: 'text/plain' })
  fireEvent.change(within(dialog).getByLabelText('CV PDF file'), { target: { files: [notPdf] } })

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('"notes.txt" is not a PDF')
  await waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0))
})

test('the API\'s own message is shown when it refuses a CV', async () => {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? { ok: false, json: async () => ({ error: 'You can have up to 10 CVs. Archive one to add another.' }) }
      : { ok: true, json: async () => emptyProfile },
  )
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add CV' }))

  const dialog = screen.getByRole('dialog', { name: 'Add a CV' })
  fireEvent.change(within(dialog).getByLabelText('CV name'), { target: { value: 'One more' } })
  fireEvent.change(within(dialog).getByLabelText('CV PDF file'), {
    target: { files: [new File(['%PDF-1.4'], 'one.pdf', { type: 'application/pdf' })] },
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save CV' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('You can have up to 10 CVs.')
})

const cvRows = (dialog: HTMLElement) => [...dialog.querySelectorAll<HTMLElement>('.ds-row')]

test('clicking a Target Role opens the CV list on the right with the default first, already shown on the left', async () => {
  stubProfile(profile)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: /^Frontend Engineer\s+\d+ CVs?$/ }))

  const dialog = screen.getByRole('dialog', { name: 'CVs for Frontend Engineer' })
  const rows = cvRows(dialog)
  // ML CV is the default, so it is first even though Frontend CV was added before it.
  expect(rows[0]).toHaveTextContent('ML CV')
  expect(rows[0]).toHaveTextContent('default')
  expect(rows[1]).toHaveTextContent('Frontend CV')
  expect(within(rows[0]).queryByRole('button', { name: 'Make default' })).not.toBeInTheDocument()
  expect(within(dialog).getByTitle('Preview of ml.pdf')).toBeInTheDocument()
  expect(within(rows[0]).getByRole('button', { name: /ML CV/ })).toHaveAttribute('aria-current', 'true')
  // No per-row Preview or Download buttons: selecting a row shows it, and the viewer has its own download.
  expect(within(dialog).queryByRole('button', { name: 'Preview' })).not.toBeInTheDocument()
  expect(within(dialog).queryByRole('link', { name: 'Download' })).not.toBeInTheDocument()

  fireEvent.click(within(rows[1]).getByRole('button', { name: /Frontend CV/ }))
  expect(within(dialog).getByTitle('Preview of frontend.pdf')).toBeInTheDocument()
  expect(within(rows[1]).getByRole('button', { name: /Frontend CV/ })).toHaveAttribute('aria-current', 'true')
  expect(within(rows[0]).getByRole('button', { name: /ML CV/ })).not.toHaveAttribute('aria-current')
})

test('"Make default" moves that CV to the top and marks it default', async () => {
  const changed: Profile = {
    ...profile,
    targetRoles: [{ ...profile.targetRoles[0]!, defaultCvId: 'cv-fe' }, profile.targetRoles[1]!],
  }
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'PUT' ? changed : profile),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: /^Frontend Engineer\s+\d+ CVs?$/ }))

  const dialog = screen.getByRole('dialog', { name: 'CVs for Frontend Engineer' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Make default' }))

  await waitFor(() => expect(cvRows(dialog)[0]).toHaveTextContent('Frontend CV'))
  expect(cvRows(dialog)[0]).toHaveTextContent('default')
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
  expect(put?.[0]).toBe('/api/target-roles/r-fe/default-cv')
  expect(put?.[1]?.body).toBe('{"cvId":"cv-fe"}')
})

const roleOnly: Profile = {
  exists: false,
  notOnMyCv: '',
  cvs: [],
  targetRoles: [{ id: 'r-be', name: 'Backend Engineer', cvIds: [], defaultCvId: null }],
}

test('a Target Role can be added with no CV, and its row offers only "Add CV"', async () => {
  const fetchMock = stubProfile(emptyProfile, roleOnly)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add role' }))

  const dialog = screen.getByRole('dialog', { name: 'Add a Target Role' })
  expect(within(dialog).getByRole('button', { name: 'Add role' })).toBeDisabled()
  fireEvent.change(within(dialog).getByLabelText('Role name'), { target: { value: 'Backend Engineer' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add role' }))

  const heading = await screen.findByRole('heading', { name: 'Backend Engineer' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  const row = heading.closest('.ds-row') as HTMLElement
  expect(within(row).getByText('No CVs yet')).toBeInTheDocument()
  expect(within(row).queryByRole('button', { name: 'Preview the default CV' })).not.toBeInTheDocument()
  expect(within(row).getByRole('button', { name: 'Add CV' })).toBeInTheDocument()

  const post = fetchMock.mock.calls.find(([url]) => url === '/api/target-roles')
  expect(post?.[1]?.body).toBe('{"name":"Backend Engineer"}')
})

test('the API\'s message is shown when a role already exists', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? { ok: false, json: async () => ({ error: '"Backend Engineer" is already a Target Role.' }) }
        : { ok: true, json: async () => roleOnly },
    ),
  )
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add role' }))
  const dialog = screen.getByRole('dialog', { name: 'Add a Target Role' })
  fireEvent.change(within(dialog).getByLabelText('Role name'), { target: { value: 'backend engineer' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add role' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('already a Target Role')
})

test('a role with no CV opens a modal that offers to add one, with that role ticked', async () => {
  stubProfile(roleOnly)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: /^Backend Engineer\s+No CVs yet$/ }))

  const dialog = screen.getByRole('dialog', { name: 'CVs for Backend Engineer' })
  expect(within(dialog).getByRole('heading', { name: 'No CV for this role yet' })).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add CV' }))

  const form = screen.getByRole('dialog', { name: 'Add a CV' })
  expect(within(form).getByLabelText('Backend Engineer')).toBeChecked()
})

test('the CV name starts as the file name, and is not overwritten once typed', async () => {
  stubProfile(emptyProfile)
  render(<ProfilePage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add CV' }))
  const dialog = screen.getByRole('dialog', { name: 'Add a CV' })
  const choose = (name: string) =>
    fireEvent.change(within(dialog).getByLabelText('CV PDF file'), {
      target: { files: [new File(['%PDF-1.4'], name, { type: 'application/pdf' })] },
    })

  choose('Bahar_Arabzade-Frontend CV.pdf')
  expect(within(dialog).getByLabelText('CV name')).toHaveValue('Bahar Arabzade Frontend CV')

  // Removing the file and choosing another keeps a name that is already there.
  fireEvent.change(within(dialog).getByLabelText('CV name'), { target: { value: 'My Frontend CV' } })
  fireEvent.click(within(dialog).getByRole('button', { name: /^Remove / }))
  choose('other.pdf')
  expect(within(dialog).getByLabelText('CV name')).toHaveValue('My Frontend CV')
})

test('deleting a Target Role asks first, then removes the role and keeps the CVs', async () => {
  const after: Profile = {
    ...profile,
    cvs: profile.cvs.map((cv) => ({ ...cv, roleIds: cv.roleIds.filter((id) => id !== 'r-ml') })),
    targetRoles: [profile.targetRoles[0]!],
  }
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'DELETE' ? after : profile),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)

  const ml = (await screen.findByRole('heading', { name: 'ML Engineer' })).closest('.ds-row') as HTMLElement
  fireEvent.click(within(ml).getByRole('button', { name: 'Delete the Target Role ML Engineer' }))

  // Nothing is deleted until it is confirmed.
  const dialog = screen.getByRole('dialog', { name: 'Delete ML Engineer' })
  expect(dialog).toHaveTextContent('Its 1 CV stay in your CVs list')
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete role' }))
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'ML Engineer' })).not.toBeInTheDocument())

  const del = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')
  expect(del?.[0]).toBe('/api/target-roles/r-ml')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'ML CV' })).toBeInTheDocument()
})

test('Cancel in the delete question deletes nothing', async () => {
  const fetchMock = stubProfile(profile)
  render(<ProfilePage />)
  const ml = (await screen.findByRole('heading', { name: 'ML Engineer' })).closest('.ds-row') as HTMLElement
  fireEvent.click(within(ml).getByRole('button', { name: 'Delete the Target Role ML Engineer' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'ML Engineer' })).toBeInTheDocument()
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
})

test('the "Not on my CV" box shows the saved text, and saving it leaves the CVs and roles as they are', async () => {
  const withText: Profile = { ...profile, notOnMyCv: 'Volunteer mentor.' }
  const after: Profile = { ...withText, notOnMyCv: 'Volunteer mentor. Speaks Dutch.' }
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'PUT' ? after : withText),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)

  const box = await screen.findByLabelText('Not on my CV text')
  expect(box).toHaveValue('Volunteer mentor.')
  fireEvent.change(box, { target: { value: 'Volunteer mentor. Speaks Dutch.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save text' }))

  await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument())
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
  expect(put?.[0]).toBe('/api/profile/not-on-my-cv')
  expect(put?.[1]?.body).toBe('{"text":"Volunteer mentor. Speaks Dutch."}')
  expect(screen.getByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument()
  expect(screen.getByLabelText('Not on my CV text')).toHaveValue('Volunteer mentor. Speaks Dutch.')
})

test('the "Not on my CV" box is there before the first CV', async () => {
  stubProfile(emptyProfile)
  render(<ProfilePage />)
  expect(await screen.findByLabelText('Not on my CV text')).toHaveValue('')
})

test('renaming a Target Role opens a small form with the current name, and saving shows the new name', async () => {
  const after: Profile = {
    ...profile,
    targetRoles: [{ ...profile.targetRoles[0]!, name: 'Senior Frontend Engineer' }, profile.targetRoles[1]!],
  }
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'PATCH' ? after : profile),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)

  const row = (await screen.findByRole('heading', { name: 'Frontend Engineer' })).closest('.ds-row') as HTMLElement
  fireEvent.click(within(row).getByRole('button', { name: 'Rename the Target Role Frontend Engineer' }))

  const dialog = screen.getByRole('dialog', { name: 'Rename Target Role' })
  const input = within(dialog).getByLabelText('Role name')
  expect(input).toHaveValue('Frontend Engineer')
  // Nothing to save until the name changes.
  expect(within(dialog).getByRole('button', { name: 'Save name' })).toBeDisabled()

  fireEvent.change(input, { target: { value: 'Senior Frontend Engineer' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save name' }))

  expect(await screen.findByRole('heading', { name: 'Senior Frontend Engineer' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
  expect(patch?.[0]).toBe('/api/target-roles/r-fe')
  expect(patch?.[1]?.body).toBe('{"name":"Senior Frontend Engineer"}')
})

test('the API\'s message is shown when the new name is taken, and the form stays open', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'PATCH'
        ? { ok: false, json: async () => ({ error: '"ML Engineer" is already a Target Role.' }) }
        : { ok: true, json: async () => profile },
    ),
  )
  render(<ProfilePage />)

  const row = (await screen.findByRole('heading', { name: 'Frontend Engineer' })).closest('.ds-row') as HTMLElement
  fireEvent.click(within(row).getByRole('button', { name: 'Rename the Target Role Frontend Engineer' }))
  const dialog = screen.getByRole('dialog', { name: 'Rename Target Role' })
  fireEvent.change(within(dialog).getByLabelText('Role name'), { target: { value: 'ML Engineer' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save name' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('already a Target Role')
  expect(within(dialog).getByLabelText('Role name')).toHaveValue('ML Engineer')
})

function cvRow(name: string) {
  return screen.getByRole('heading', { name }).closest('.ds-row') as HTMLElement
}

test('renaming a CV opens a small form with the current name, and saving shows the new name', async () => {
  const after: Profile = { ...profile, cvs: [{ ...profile.cvs[0]!, name: 'Frontend CV 2026' }, profile.cvs[1]!] }
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'PATCH' ? after : profile),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)

  await screen.findByRole('heading', { name: 'Frontend CV' })
  fireEvent.click(within(cvRow('Frontend CV')).getByRole('button', { name: 'Rename the CV Frontend CV' }))

  const dialog = screen.getByRole('dialog', { name: 'Rename CV' })
  const input = within(dialog).getByLabelText('CV name')
  expect(input).toHaveValue('Frontend CV')
  expect(within(dialog).getByRole('button', { name: 'Save name' })).toBeDisabled()

  fireEvent.change(input, { target: { value: 'Frontend CV 2026' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save name' }))

  expect(await screen.findByRole('heading', { name: 'Frontend CV 2026' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
  expect(patch?.[0]).toBe('/api/cvs/cv-fe')
  expect(patch?.[1]?.body).toBe('{"name":"Frontend CV 2026"}')
})

test('deleting a CV asks first, says it is for good, and only deletes after the confirmation', async () => {
  const after: Profile = {
    ...profile,
    cvs: [profile.cvs[0]!],
    targetRoles: [
      { ...profile.targetRoles[0]!, cvIds: ['cv-fe'], defaultCvId: 'cv-fe' },
      { ...profile.targetRoles[1]!, cvIds: [], defaultCvId: null },
    ],
  }
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
    ok: true,
    json: async () => (init?.method === 'DELETE' ? after : profile),
  }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProfilePage />)

  await screen.findByRole('heading', { name: 'ML CV' })
  fireEvent.click(within(cvRow('ML CV')).getByRole('button', { name: 'Delete the CV ML CV' }))

  const dialog = screen.getByRole('dialog', { name: 'Delete ML CV' })
  expect(dialog).toHaveTextContent('for good')
  // It is the default CV of both roles, so the question says what happens to them.
  expect(dialog).toHaveTextContent('newest remaining CV')
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete CV' }))
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'ML CV' })).not.toBeInTheDocument())

  expect(fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')?.[0]).toBe('/api/cvs/cv-ml')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  // The roles stay.
  expect(screen.getByRole('heading', { name: 'ML Engineer' })).toBeInTheDocument()
})

test('a CV that is nobody\'s default is deleted without the default warning, and Cancel deletes nothing', async () => {
  const fetchMock = stubProfile(profile)
  render(<ProfilePage />)

  await screen.findByRole('heading', { name: 'Frontend CV' })
  fireEvent.click(within(cvRow('Frontend CV')).getByRole('button', { name: 'Delete the CV Frontend CV' }))
  const dialog = screen.getByRole('dialog', { name: 'Delete Frontend CV' })
  expect(dialog).not.toHaveTextContent('newest remaining CV')

  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
})
