import type { Job } from './job.ts'

/** Handful of English postings in the Netherlands, standing in for a real Job Source. */
/** Newest posted date first, which is also the list order. */
export const sampleJobs: Job[] = [
  {
    id: 'sample-lowlands-fullstack',
    title: 'Full-stack Engineer',
    company: 'Lowlands Payments',
    location: 'Amsterdam, Netherlands',
    url: 'https://example.com/jobs/sample-lowlands-fullstack',
    source: 'Sample',
    description: 'Take a payment feature from the API through to the page that shows it. TypeScript on both sides.',
    postedAt: postedOn(1),
  },
  {
    id: 'sample-dune-junior-ml',
    title: 'Junior Machine Learning Engineer',
    company: 'Dune Research',
    location: null,
    url: 'https://example.com/jobs/sample-dune-junior-ml',
    source: 'Sample',
    description: 'A first ML role: ship small models with people who review the work. Python, and a willingness to learn the data.',
    postedAt: postedOn(2),
  },
  {
    id: 'sample-canal-software',
    title: 'Software Engineer',
    company: 'Canal Co',
    location: 'Utrecht, Netherlands',
    url: 'https://example.com/jobs/sample-canal-software',
    source: 'Sample',
    description: 'Work on the services behind a product used across the Netherlands. TypeScript and PostgreSQL.',
    postedAt: postedOn(4),
  },
  {
    id: 'sample-harbour-frontend',
    title: 'Frontend Engineer',
    company: 'Harbour Studio',
    location: 'Rotterdam, Netherlands',
    url: 'https://example.com/jobs/sample-harbour-frontend',
    source: 'Sample',
    description: 'Build the screens customers book with. React, TypeScript, and care for keyboard and phone use.',
    postedAt: postedOn(6),
  },
  {
    id: 'sample-northwind-frontend',
    title: 'Frontend Engineer',
    company: 'Northwind Labs',
    location: 'Amsterdam, Netherlands',
    url: 'https://example.com/jobs/sample-northwind-frontend',
    source: 'Sample',
    description: 'Build the web app customers open every day. React, TypeScript, and accessible UI.',
    postedAt: postedOn(12),
  },
]

/** Calendar day, local to this machine, so the list still reads "1d ago" after a restart. */
function postedOn(daysAgo: number): string {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
