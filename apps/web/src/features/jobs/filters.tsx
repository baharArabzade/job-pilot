import { Button } from '../../shared/components/button/button.tsx'
import { Chip, ToggleChip } from '../../shared/components/chip/chip.tsx'
import { Hint } from '../../shared/components/hint/hint.tsx'
import { MenuItem } from '../../shared/components/menu-item/menu-item.tsx'
import { daysSincePosted, type Job } from './jobs.ts'

export type FilterChip = {
  id: string
  field: string
  op: string
  value: string
}

export type QuickFilters = {
  amsterdam: boolean
  recent: boolean
  remote: boolean
}

export type FilterState = {
  activeSet: string
  chips: FilterChip[]
  quick: QuickFilters
  adding: boolean
  menu: boolean
}

export const FILTER_SETS: Record<string, { name: string; chips: FilterChip[] }> = {
  frontend: {
    name: 'Frontend',
    chips: [
      { id: 'role', field: 'Target Role', op: 'contains', value: 'Frontend, Full-stack' },
      { id: 'lang', field: 'Language', op: 'is', value: 'English' },
      { id: 'loc', field: 'Location', op: 'is', value: 'Netherlands' },
    ],
  },
  ml: {
    name: 'Junior-friendly ML',
    chips: [
      { id: 'role', field: 'Target Role', op: 'contains', value: 'Junior-friendly ML' },
      { id: 'sen', field: 'Seniority', op: 'is', value: 'Junior' },
      { id: 'lang', field: 'Language', op: 'is', value: 'English' },
    ],
  },
}

const ADDABLE_FILTERS: FilterChip[] = [
  { id: 'sen', field: 'Seniority', op: 'is', value: 'Junior' },
  { id: 'ams', field: 'Location', op: 'is', value: 'Amsterdam' },
  { id: 'soft', field: 'Target Role', op: 'contains', value: 'Software Engineer' },
]

export const initialFilters: FilterState = {
  activeSet: 'frontend',
  chips: FILTER_SETS.frontend.chips.map((chip) => ({ ...chip })),
  quick: { amsterdam: false, recent: false, remote: false },
  adding: false,
  menu: false,
}

type Tags = {
  roles: string[]
  seniority: string
  language: string
  remote: boolean
  days: number
  place: string | null
}

function tagsFor(job: Job): Tags {
  const title = job.title.toLowerCase()
  const roles: string[] = []
  if (title.includes('front')) roles.push('frontend')
  if (title.includes('full')) roles.push('fullstack')
  if (title.includes('machine learning') || /\bml\b/.test(title)) roles.push('ml')
  if (title.includes('software')) roles.push('software')
  return {
    roles,
    seniority: title.includes('junior') ? 'junior' : 'mid',
    language: 'English',
    remote: false,
    days: daysSincePosted(job.postedAt) ?? 99,
    place: job.location?.split(',')[0]?.trim() || null,
  }
}

function roleKeys(value: string): string[] {
  return value.split(',').map((part) => {
    const text = part.trim().toLowerCase()
    if (text.includes('full')) return 'fullstack'
    if (text.includes('ml')) return 'ml'
    if (text.includes('software')) return 'software'
    if (text.includes('front')) return 'frontend'
    return text
  })
}

/** Example checks from the main-screens prototype. Which Filters exist is still open. */
export function jobPasses(job: Job, filters: FilterState): boolean {
  const tags = tagsFor(job)
  for (const chip of filters.chips) {
    if (chip.id === 'role' || chip.id === 'soft') {
      const keys = roleKeys(chip.value)
      if (!keys.some((key) => tags.roles.includes(key))) return false
    } else if (chip.id === 'lang' && tags.language !== chip.value) {
      return false
    } else if ((chip.id === 'loc' && chip.value === 'Amsterdam') || chip.id === 'ams') {
      if (tags.place !== 'Amsterdam') return false
    } else if (chip.id === 'sen' && tags.seniority !== 'junior') {
      return false
    }
  }
  if (filters.quick.amsterdam && tags.place !== 'Amsterdam') return false
  if (filters.quick.recent && !(tags.days <= 7)) return false
  if (filters.quick.remote && !tags.remote) return false
  return true
}

export function FilterBar({
  filters,
  onChange,
}: {
  filters: FilterState
  onChange: (next: FilterState) => void
}) {
  const setName =
    filters.activeSet && FILTER_SETS[filters.activeSet]
      ? FILTER_SETS[filters.activeSet].name
      : 'Custom'
  const countLabel = filters.chips.length === 1 ? '1 Filter applied' : `${filters.chips.length} Filters applied`

  return (
    <aside className="filters">
      <div className="fcard">
        <div className="fhead">
          <Button
            className="setname"
            variant="link"
            aria-expanded={filters.menu}
            onClick={() => onChange({ ...filters, menu: !filters.menu })}
          >
            {setName} ▾
          </Button>
          <Button
            variant="link"
            onClick={() =>
              onChange({
                ...filters,
                chips: [],
                quick: { amsterdam: false, recent: false, remote: false },
                activeSet: '',
                adding: false,
                menu: false,
              })
            }
          >
            Clear
          </Button>
        </div>
        {filters.menu && (
          <div className="menulist">
            {Object.entries(FILTER_SETS).map(([id, set]) => (
              <MenuItem key={id} onClick={() => applySet(filters, id, onChange)}>
                {set.name}
              </MenuItem>
            ))}
          </div>
        )}
        <p className="applied">{countLabel}</p>
        {filters.chips.length === 0 && <Hint>No Filters. Every Job is shown.</Hint>}
        {filters.chips.map((chip) => (
          <Chip
            key={chip.id}
            removeLabel={`Remove the filter ${chip.field} ${chip.op} ${chip.value}`}
            onRemove={() =>
              onChange({
                ...filters,
                chips: filters.chips.filter((item) => item.id !== chip.id),
                activeSet: '',
              })
            }
          >
            <b>{chip.field}</b> <i>{chip.op}</i> {chip.value}
          </Chip>
        ))}
        <Button variant="link" onClick={() => onChange({ ...filters, adding: !filters.adding })}>
          {filters.adding ? 'Close' : '+ Add filter'}
        </Button>
        {filters.adding && (
          <div className="menulist">
            {ADDABLE_FILTERS.map((chip) => (
              <MenuItem
                key={chip.id}
                onClick={() => {
                  if (filters.chips.some((item) => item.id === chip.id)) {
                    onChange({ ...filters, adding: false })
                    return
                  }
                  onChange({
                    ...filters,
                    chips: filters.chips.concat({ ...chip }),
                    activeSet: '',
                    adding: false,
                  })
                }}
              >
                {chip.field} {chip.op} {chip.value}
              </MenuItem>
            ))}
          </div>
        )}
        <div className="quick">
          <QuickFilter filters={filters} id="remote" label="Remote" onChange={onChange} />
          <QuickFilter filters={filters} id="recent" label="Last 7 days" onChange={onChange} />
          <QuickFilter filters={filters} id="amsterdam" label="Amsterdam" onChange={onChange} />
        </div>
      </div>
      <div className="fcard saved">
        <h3>Saved Filters</h3>
        <div className="menulist">
          {Object.entries(FILTER_SETS).map(([id, set]) => (
            <MenuItem key={id} selected={filters.activeSet === id} onClick={() => applySet(filters, id, onChange)}>
              {set.name}
            </MenuItem>
          ))}
        </div>
      </div>
      <Hint>Example Filters, so you can judge the layout. Which checks exist is still open.</Hint>
    </aside>
  )
}

function applySet(filters: FilterState, id: string, onChange: (next: FilterState) => void) {
  const set = FILTER_SETS[id]
  if (!set) return
  onChange({
    ...filters,
    activeSet: id,
    chips: set.chips.map((chip) => ({ ...chip })),
    quick: { amsterdam: false, recent: false, remote: false },
    adding: false,
    menu: false,
  })
}

function QuickFilter({
  filters,
  id,
  label,
  onChange,
}: {
  filters: FilterState
  id: keyof QuickFilters
  label: string
  onChange: (next: FilterState) => void
}) {
  return (
    <ToggleChip
      pressed={filters.quick[id]}
      onChange={(pressed) => onChange({ ...filters, quick: { ...filters.quick, [id]: pressed } })}
    >
      {label}
    </ToggleChip>
  )
}
