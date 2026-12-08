import { expect, test, vi } from 'vitest'
import { readPosting } from './read-posting.ts'

const publicLookup = async () => ['93.184.216.34']

test('a page with JobPosting JSON-LD becomes a preview', async () => {
  const html = `<html><head>
    <script type="application/ld+json">
      {"@graph":[{"@type":"JobPosting","title":"Frontend Engineer","datePosted":"2026-12-01",
        "description":"<p>Build the web app.</p>","hiringOrganization":{"name":"Northwind"},
        "jobLocation":{"address":{"addressLocality":"Amsterdam","addressCountry":"Netherlands"}}}]}
    </script>
  </head></html>`
  const fetchImpl = vi.fn(async () => new Response(html, { status: 200 }))

  const outcome = await readPosting('https://jobs.example/frontend', { fetch: fetchImpl, lookupHost: publicLookup })

  expect(outcome).toEqual({
    outcome: 'preview',
    draft: {
      title: 'Frontend Engineer',
      company: 'Northwind',
      location: 'Amsterdam, Netherlands',
      url: 'https://jobs.example/frontend',
      description: 'Build the web app.',
      postedAt: '2026-12-01',
    },
  })
})

test('escaped posting HTML still keeps paragraphs, lists, and bold', async () => {
  const html = `<script type="application/ld+json">${JSON.stringify({
    '@type': 'JobPosting',
    title: 'Senior Software Engineer',
    hiringOrganization: { name: 'Takeaway' },
    description:
      '&lt;br /&gt;&lt;p&gt;&lt;b&gt;Ready for a challenge?&lt;/b&gt;&lt;/p&gt;&lt;br /&gt;&lt;h2&gt;&lt;span&gt;&lt;b&gt;About this role&lt;/b&gt;&lt;/span&gt;&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;Experience in .NET &amp; C#&lt;/li&gt;&lt;/ul&gt;',
  })}</script>`
  const fetchImpl = vi.fn(async () => new Response(html, { status: 200 }))
  const outcome = await readPosting('https://careers.example/senior', { fetch: fetchImpl, lookupHost: publicLookup })
  expect(outcome).toMatchObject({
    outcome: 'preview',
    draft: {
      description: '**Ready for a challenge?**\n\n**About this role**\n\n- Experience in .NET & C#',
    },
  })
})

test('a posting keeps paragraphs, lists, and bold', async () => {
  const html = `<script type="application/ld+json">${JSON.stringify({
    '@type': 'JobPosting',
    title: 'Backend Software Engineer',
    hiringOrganization: { name: 'Takeaway' },
    description:
      '<p>Ready for a challenge?</p><p><strong>About this role</strong></p><ul><li>Experience in .NET &amp; C#</li><li>Solid understanding of HTTP</li></ul>',
  })}</script>`
  const fetchImpl = vi.fn(async () => new Response(html, { status: 200 }))
  const outcome = await readPosting('https://jobs.example/takeaway', { fetch: fetchImpl, lookupHost: publicLookup })
  expect(outcome).toMatchObject({
    outcome: 'preview',
    draft: {
      description: 'Ready for a challenge?\n\n**About this role**\n\n- Experience in .NET & C#\n- Solid understanding of HTTP',
    },
  })
})

test('a Greenhouse link is read from the public job API', async () => {
  const fetchImpl = vi.fn(async () =>
    Response.json({
      title: 'Backend Engineer',
      company_name: 'Canal Co',
      location: { name: 'Utrecht' },
      content: '<p>TypeScript and PostgreSQL.</p>',
      first_published: '2026-11-02T10:00:00Z',
    }),
  )

  const outcome = await readPosting('https://job-boards.greenhouse.io/canal/jobs/42', {
    fetch: fetchImpl,
    lookupHost: publicLookup,
  })

  expect(fetchImpl).toHaveBeenCalledWith(
    'https://boards-api.greenhouse.io/v1/boards/canal/jobs/42',
    expect.objectContaining({ redirect: 'manual' }),
  )
  expect(outcome).toMatchObject({
    outcome: 'preview',
    draft: {
      title: 'Backend Engineer',
      company: 'Canal Co',
      location: 'Utrecht',
      description: 'TypeScript and PostgreSQL.',
      postedAt: '2026-11-02',
    },
  })
})

test('a LinkedIn job link is read from the guest job page', async () => {
  const html = `
    <h2 class="top-card-layout__title">Frontend Developer</h2>
    <a class="topcard__org-name-link">agap2 Netherlands</a>
    <span class="topcard__flavor topcard__flavor--bullet">Rotterdam, South Holland, Netherlands</span>
    <span class="posted-time-ago__text">3 hours ago</span>
    <div class="show-more-less-html__markup"><p>Build the web app.</p></div>`
  const fetchImpl = vi.fn(async () => new Response(html, { status: 200 }))

  const outcome = await readPosting('https://www.linkedin.com/jobs/view/4498698145/', {
    fetch: fetchImpl,
    lookupHost: publicLookup,
  })

  expect(fetchImpl).toHaveBeenCalledWith(
    'https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/4498698145',
    expect.objectContaining({ redirect: 'manual' }),
  )
  expect(outcome).toMatchObject({
    outcome: 'preview',
    draft: {
      title: 'Frontend Developer',
      company: 'agap2 Netherlands',
      location: 'Rotterdam, South Holland, Netherlands',
      url: 'https://www.linkedin.com/jobs/view/4498698145/',
      description: 'Build the web app.',
    },
  })
  if (outcome.outcome === 'preview') expect(outcome.draft.postedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
})

test('an Indeed link asks for the posting text', async () => {
  const outcome = await readPosting('https://nl.indeed.com/viewjob?jk=abc', { lookupHost: publicLookup })
  expect(outcome.outcome).toBe('need-paste')
})

test('a private address is not fetched', async () => {
  const fetchImpl = vi.fn()
  const outcome = await readPosting('http://127.0.0.1/latest/meta-data', {
    fetch: fetchImpl,
    lookupHost: publicLookup,
  })
  expect(outcome.outcome).toBe('need-paste')
  expect(fetchImpl).not.toHaveBeenCalled()
})

test('a page with no posting asks for the text', async () => {
  const fetchImpl = vi.fn(async () => new Response('<html><title>Home</title></html>', { status: 200 }))
  const outcome = await readPosting('https://jobs.example/empty', { fetch: fetchImpl, lookupHost: publicLookup })
  expect(outcome).toMatchObject({ outcome: 'need-paste' })
})
