// The person's own job searches on LinkedIn, read as them (Kenil's yes, 10 Dec): a search they made
// with their own filters, by its address, and the page of a posting. A day's reading is small and
// held here, not by whoever asks: the first 50 jobs of each search, the newest first, up to those
// already known; at most 100 postings opened across all searches; and one check page ends
// LinkedIn for the day. Nothing is kept but what the day has read so far, on the connection's
// cursor, and nothing is ever written to LinkedIn: no application, no saved job, no message.
import { type BrowserEngine, type Call, Problem } from '@alpha/connector-sdk'

const SITE = 'https://www.linkedin.com'
const VIEW = '^/jobs/view/(?:[^/]*-)?\\d+/?$'
export const JOBS_A_SEARCH = 50 // a day, for each search (his call 9)
export const POSTINGS_A_DAY = 100 // across all searches (his call 10)
const A_PAGE = 25 // what one page of a search lists
// LinkedIn's newer results page (seen 13 Dec 2026): each job a card that is no link, its id in an
// attribute; the one link to a posting is the job open beside the list
const CARDS = { attribute: 'componentkey', pattern: '^job-card-component-ref-(\\d+)$' }

// What the day has read so far, and how far the connections read has come, as the cursor keeps it.
export interface Day {
  whole?: string // the day a read of the connections reached the end of the list
  day?: string
  listed?: Record<string, string[]> // each search's jobs listed today, by id
  opened?: string[] // the postings opened today, by id
  stopped?: string // the day LinkedIn showed a check page
}

const today = () => new Date().toISOString().slice(0, 10)

export function dayOf(cursor: string | null, now = today()): Day {
  if (!cursor) return { day: now }
  // before 12 Dec the cursor said only how far the connections read had come
  if (cursor.startsWith('whole:')) return { whole: cursor.slice(6), day: now }
  let was: Day
  try {
    was = JSON.parse(cursor) as Day
  } catch {
    return { day: now }
  }
  if (was.day === now) return was
  return { ...(was.whole ? { whole: was.whole } : {}), day: now }
}

export const keepDay = (c: Call, d: Day) => c.host.setCursor(JSON.stringify(d))

// LinkedIn showed a check page today: nothing more of it is read until tomorrow.
export function refuseStopped(d: Day): void {
  if (d.stopped)
    throw new Problem(
      'LinkedIn asked today whether a person is reading, so Alpha reads nothing more of it until tomorrow. Open LinkedIn yourself and answer what it asks.',
      'blocked',
    )
}

// One read of LinkedIn: a check page ends the day, kept before it is said.
export async function reading<T>(c: Call, d: Day, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof Problem && err.kind === 'blocked') {
      d.stopped = d.day ?? today()
      keepDay(c, d)
    }
    throw err
  }
}

export const jobIdOf = (href: string): string | null =>
  /^(\d{6,})$/.exec(href.trim())?.[1] ??
  /linkedin\.com\/jobs\/view\/(?:[^/?#]*-)?(\d+)/i.exec(href)?.[1] ??
  null

export const jobAt = (id: string) => `${SITE}/jobs/view/${id}/`

// The place a search's address asks for in words (location), where it names none by LinkedIn's own id
// for it: what LinkedIn's newer page passes over, searching its own country instead.
export function placeAsked(address: string): string | null {
  const u = new URL(address.trim())
  return u.searchParams.get('geoId') ? null : u.searchParams.get('location')?.trim() || null
}

// The place the page says it searched, under its count of results, when it says one.
export const placeSaid = (words: string): string | null =>
  /\bresults?\s*\n\s*([^\n]{2,80}?)\s*(?:\n|$)/i.exec(words)?.[1]?.trim() ?? null

// A search's address as it is read: the person's own filters, the newest first, from its start. A
// place asked for in words goes into the words searched, which LinkedIn reads ("AI developer in
// India").
export function searchOf(address: string): string {
  const no = () =>
    new Problem(
      'That is not a job search on LinkedIn: make the search on LinkedIn’s Jobs with your own filters, then copy its address.',
    )
  let u: URL
  try {
    u = new URL(address.trim())
  } catch {
    throw no()
  }
  if (
    !/(^|\.)linkedin\.com$/i.test(u.hostname) ||
    !/^\/jobs\/search(-results)?\/?$/.test(u.pathname)
  )
    throw no()
  const kept = [...u.searchParams].filter(
    ([k]) =>
      !/^(currentJobId|start|sortBy|origin\w*|refId|trackingId|trk|lipi|position|pageNum|spellCorrectionEnabled)$/i.test(
        k,
      ),
  )
  const place = placeAsked(u.href)
  const said = kept.find(([k]) => k === 'keywords')
  if (place && said && !said[1].toLowerCase().includes(place.toLowerCase()))
    said[1] = `${said[1]} in ${place}`
  kept.sort(([a], [b]) => a.localeCompare(b))
  const out = new URL(`${SITE}${u.pathname.replace(/\/?$/, '/')}`)
  for (const [k, v] of kept) out.searchParams.set(k, v)
  out.searchParams.set('sortBy', 'DD')
  return out.href
}

export interface ListedJob {
  id: string
  address: string
  title: string
  company: string | null
  place: string | null
  pay: string | null
  posted: string | null // as LinkedIn says it: "2 days ago"
  promoted: boolean
  easy_apply: boolean
}

// an amount of something: LinkedIn's own “Try Premium for £0” on every posting is no pay
const PAY =
  /[$£€₹]\s?[1-9]|\b(?:USD|GBP|EUR|INR|AUD|CAD|SGD|AED)\s?[1-9]|\b\d[\d,.]*\s?(?:LPA|lakhs?)\b/i
const AGO = /\b(?:\d+|an?)\s+(?:minute|hour|day|week|month)s?\s+ago\b|\bjust now\b/i
const CHIP =
  /^(?:promoted(?: by hirer)?|easy apply|apply|save|saved|dismiss\b.*|viewed|applied\b.*|actively (?:reviewing|recruiting).*|be an early applicant|early applicant|with verification|verified job|\d+ (?:school |company )?(?:alum\w*|connections?)\b.*|.* works? here|your profile matches.*|new|·)$/i

// A job from what its card in the list says: LinkedIn puts the title first (said twice, once for
// a screen reader), then the company, then the place.
export function listedJob(link: { href: string; text: string; card: string }): ListedJob | null {
  const id = jobIdOf(link.href)
  if (!id) return null
  const clean = (s: string) =>
    s
      .replace(/\s+/g, ' ')
      .replace(/^selected,\s+/i, '')
      .replace(/\s+(?:with verification|\(verified job\))$/i, '')
      .trim()
  const lines = link.card.split('\n').map(clean).filter(Boolean)
  const title = clean(link.text.split('\n').find((l) => l.trim()) ?? '') || lines[0] || ''
  if (!title) return null
  const said = lines.filter((l) => l !== title && !CHIP.test(l))
  const plain = said.filter((l) => !PAY.test(l) && !AGO.test(l))
  return {
    id,
    address: jobAt(id),
    title,
    company: plain[0] ?? null,
    place: plain[1] ?? null,
    pay: said.find((l) => PAY.test(l)) ?? null,
    posted: lines.map((l) => AGO.exec(l)?.[0]).find(Boolean) ?? null,
    promoted: lines.some((l) => /^promoted\b/i.test(l)),
    easy_apply: lines.some((l) => /^easy apply$/i.test(l)),
  }
}

const NONE = /no matching jobs|no results found|couldn.t find (?:a match|any)|(?<![\d,.])0 results/i

// How many jobs the page says the search has ("1,240 results"), when it says.
export function resultsIn(words: string): number | null {
  const n = /(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d+)\+?\s+results\b/i.exec(words)?.[1]
  return n ? Number(n.replaceAll(',', '')) : null
}

// Whether two ways of saying a place may be one: either holds the other's first part.
const near = (a: string, b: string): boolean => {
  const first = (s: string) => s.split(',')[0]?.trim().toLowerCase() ?? ''
  return a.toLowerCase().includes(first(b)) || b.toLowerCase().includes(first(a))
}

export interface Listed {
  jobs: ListedJob[] // the new ones, the newest first
  seen: number // how many the search showed, those already known too
  ended: 'known' | 'end' | 'enough' // at those known, at the end of the search, or at the day's 50
}

// The jobs a search shows that are not known yet: a page at a time, 25 to a page, until one is
// known, the search ends, or the day's first 50 are read. A promoted job is out of its order, so
// one already known does not end the read.
export async function listJobs(
  c: Call,
  browser: BrowserEngine,
  address: string,
  knownJobs: string[],
): Promise<Listed> {
  const search = searchOf(address)
  const d = dayOf(c.host.cursor())
  refuseStopped(d)
  const known = new Set(knownJobs.flatMap((k) => jobIdOf(k) ?? []))
  const listed = new Set(d.listed?.[search] ?? [])
  const found = new Map<string, ListedJob>()
  let ended: Listed['ended'] = 'enough'
  for (let start = 0; start < JOBS_A_SEARCH; start += A_PAGE) {
    const at = new URL(search)
    if (start) at.searchParams.set('start', String(start))
    const page = await c.call('jobs', { search, start }, () =>
      reading(c, d, () =>
        browser.scrollLinks(at.href, { pattern: VIEW, cards: CARDS, asPerson: true, rounds: 20 }),
      ),
    )
    const jobs = page.links.flatMap((l) => listedJob(l) ?? [])
    const fresh = jobs.filter((j) => !found.has(j.id))
    if (!jobs.length && !start && !NONE.test(page.words ?? ''))
      // never an empty answer for a page that could not be read
      throw new Problem(
        'LinkedIn showed that search, but no job on it that Alpha could read: its pages may have changed.',
      )
    // nor a few of many as if they were all: a page shows 25 where the search has as many
    const says = resultsIn(page.words ?? '')
    if (!start && says !== null && jobs.length < Math.min(says, A_PAGE) / 2)
      throw new Problem(
        `LinkedIn says that search has ${says.toLocaleString('en-US')} jobs, and Alpha could read only ${jobs.length} of the first page: its pages may have changed.`,
      )
    // another place's jobs are not what was asked for
    const asked = placeAsked(address)
    const searched = placeSaid(page.words ?? '')
    if (!start && asked && searched && !near(asked, searched))
      throw new Problem(
        `LinkedIn searched ${searched}, and that search asks for ${asked}. Make the search on LinkedIn’s Jobs with the place picked from its list, then copy its address.`,
      )
    for (const j of fresh) found.set(j.id, j)
    // the newer page lists by fit, whatever order is asked, so one known there ends nothing
    const byFit = page.links.some((l) => /^\d+$/.test(l.href))
    if (!byFit && jobs.some((j) => known.has(j.id) && !j.promoted)) {
      ended = 'known'
      break
    }
    if (fresh.length < A_PAGE) {
      ended = 'end'
      break
    }
  }
  const unknown = [...found.values()].filter((j) => !known.has(j.id))
  // the day's share of this search: those it listed earlier today count, and may be listed again
  const jobs: ListedJob[] = []
  for (const j of unknown) {
    if (!listed.has(j.id)) {
      if (listed.size >= JOBS_A_SEARCH) {
        ended = 'enough'
        continue
      }
      listed.add(j.id)
    }
    jobs.push(j)
  }
  keepDay(c, { ...d, listed: { ...d.listed, [search]: [...listed] } })
  return { jobs, seen: found.size, ended }
}

export interface Posting {
  id: string
  address: string
  title: string | null
  company: string | null
  place: string | null
  posted: string | null
  pay: string | null
  workplace: 'Remote' | 'Hybrid' | 'On-site' | null
  open: boolean // still taking applications
  description: string
}

const AFTER =
  /^(?:…?\s*(?:show|see) (?:more|less)|set alert for similar jobs|about the company|similar jobs|more jobs|people also viewed|benefits found in job post|requirements added by the job poster|job search faster with premium|get job alerts.*|looking for talent\??)$/i

// A posting from its page's words: the description under About the job, and what stands above it.
export function postingOf(id: string, page: { title: string; text: string }): Posting {
  const lines = page.text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim())
  const from = lines.findIndex((l) => /^about the job$/i.test(l))
  if (from < 0)
    throw new Problem(
      'LinkedIn showed that posting with no description Alpha could read: it may be gone, or its pages may have changed.',
      /no longer (?:available|exists)|page not found|doesn.t exist/i.test(page.text)
        ? 'gone'
        : 'other',
    )
  const rest = lines.slice(from + 1)
  const to = rest.findIndex((l) => AFTER.test(l))
  const description = (to < 0 ? rest : rest.slice(0, to))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const top = lines.slice(0, from).filter(Boolean)
  // "(3) Backend Engineer | Acme | LinkedIn"
  const named = page.title
    .replace(/^\(\d+\+?\)\s*/, '')
    .split(' | ')
    .map((s) => s.trim())
  const told = named.length >= 3 && /^linkedin$/i.test(named.at(-1) ?? '')
  const where = top.find((l) => AGO.test(l) && l.includes('·'))
  const workplace = top
    .map((l) => /\b(remote|hybrid|on-site)\b/i.exec(l)?.[1]?.toLowerCase())
    .find(Boolean)
  return {
    id,
    address: jobAt(id),
    title: told ? named.slice(0, -2).join(' | ') : (named[0] ?? null),
    company: told ? (named.at(-2) ?? null) : null,
    place: where?.split('·')[0]?.trim() || null,
    posted: top.map((l) => AGO.exec(l)?.[0]).find(Boolean) ?? null,
    pay: top.find((l) => PAY.test(l) && l.length < 80) ?? null,
    workplace:
      workplace === 'remote'
        ? 'Remote'
        : workplace === 'hybrid'
          ? 'Hybrid'
          : workplace
            ? 'On-site'
            : null,
    open: !/no longer accepting applications/i.test(page.text),
    description,
  }
}

// One posting's page. Past the day's 100 it is not opened, and the answer says it waits.
export async function readPosting(
  c: Call,
  browser: BrowserEngine,
  job: string,
): Promise<Posting | { later: string }> {
  const id = jobIdOf(job)
  if (!id)
    throw new Problem('That is not a job on LinkedIn: give its address, linkedin.com/jobs/view/…')
  const d = dayOf(c.host.cursor())
  refuseStopped(d)
  const opened = d.opened ?? []
  if (opened.length >= POSTINGS_A_DAY)
    return {
      later: `Alpha opened ${POSTINGS_A_DAY} LinkedIn postings today, the most it opens in a day: this one waits for tomorrow.`,
    }
  const page = await c.call('posting', { id }, async () => {
    // counted as it is opened: one that fails was a page read all the same
    keepDay(c, { ...d, opened: [...opened, id] })
    return reading(c, { ...d, opened: [...opened, id] }, () =>
      browser.open(jobAt(id), { asPerson: true }),
    )
  })
  return postingOf(id, page)
}
