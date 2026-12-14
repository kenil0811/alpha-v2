// The job searches and postings read from LinkedIn, on made-up pages shaped as it shows them: what
// a card and a posting give, and what holds a day's reading small.
import { type BrowserEngine, type Call, Problem } from '@alpha/connector-sdk'
import { describe, expect, it } from 'vitest'
import { dayOf, listedJob, listJobs, postingOf, readPosting, resultsIn, searchOf } from './jobs.ts'

const SEARCH =
  'https://www.linkedin.com/jobs/search/?currentJobId=4100000001&keywords=backend%20developer&location=India&f_TPR=r604800&origin=JOB_SEARCH_PAGE'

const link = (n: number, more = '') => ({
  href: `https://www.linkedin.com/jobs/view/${4100000000 + n}/`,
  text: `Backend Developer ${n}\nBackend Developer ${n} with verification`,
  card: `Backend Developer ${n}\nBackend Developer ${n} with verification\nFernleaf Systems\nBengaluru, Karnataka, India (Hybrid)\n₹30L/yr - ₹45L/yr\n${more}2 days ago\nEasy Apply`,
})

// A connection whose cursor is kept, and a browser that answers what a test gives it.
function reader(pages: Record<number, ReturnType<typeof link>[]>, words = '') {
  const asked: string[] = []
  let cursor: string | null = null
  const c = {
    host: { cursor: () => cursor, setCursor: (x: string | null) => (cursor = x) },
    call: (_n: string, _a: unknown, fn: () => Promise<unknown>) => fn(),
  } as unknown as Call
  const browser = {
    scrollLinks: async (url: string) => {
      asked.push(url)
      const links = pages[Number(new URL(url).searchParams.get('start') ?? 0)] ?? []
      return { url, rounds: 1, ended: 'end', links, words }
    },
    open: async (url: string) => {
      asked.push(url)
      return { title: 'Backend Developer | Fernleaf | LinkedIn', text: 'About the job\nBuild it.' }
    },
  } as unknown as BrowserEngine
  return { c, browser, asked, cursor: () => cursor, set: (x: string) => (cursor = x) }
}
const many = (from: number, n: number) => Array.from({ length: n }, (_, i) => link(from + i))

describe('a LinkedIn job search', () => {
  it('is read by its own filters, the newest first, and is nothing but a search', () => {
    expect(searchOf(SEARCH)).toBe(
      'https://www.linkedin.com/jobs/search/?f_TPR=r604800&keywords=backend+developer+in+India&location=India&sortBy=DD',
    )
    // a place picked from LinkedIn's own list is left as it is
    expect(searchOf(`${SEARCH}&geoId=102713980`)).toContain('keywords=backend+developer&')
    expect(() => searchOf('https://www.linkedin.com/in/sam/')).toThrow(/not a job search/)
    expect(() => searchOf('https://linkedin.com.example.org/jobs/search/')).toThrow(/not a job/)
    expect(() => searchOf('backend jobs')).toThrow(/not a job search/)
  })

  it('gives a job from what its card says, and what it does not say as null', () => {
    expect(listedJob(link(1, 'Promoted\n'))).toEqual({
      id: '4100000001',
      address: 'https://www.linkedin.com/jobs/view/4100000001/',
      title: 'Backend Developer 1',
      company: 'Fernleaf Systems',
      place: 'Bengaluru, Karnataka, India (Hybrid)',
      pay: '₹30L/yr - ₹45L/yr',
      posted: '2 days ago',
      promoted: true,
      easy_apply: true,
    })
    expect(
      listedJob({
        href: 'https://www.linkedin.com/jobs/view/ai-developer-at-oak-4100000009',
        text: 'AI Developer',
        card: 'AI Developer\nOak Labs\nRemote, India',
      }),
    ).toMatchObject({ id: '4100000009', company: 'Oak Labs', pay: null, posted: null })
  })

  it('reads the newer page, its jobs cards with no links, by fit: one already known ends nothing', async () => {
    const card = (n: number) => ({
      href: String(4100000000 + n),
      text: `Selected, AI Engineer ${n} (Verified job)`,
      card: `Selected, AI Engineer ${n} (Verified job)\nAI Engineer ${n} \n\nOstler and Reed\n\nPune (Hybrid)\n\n1 school alumni works here\n\nPosted 5 days ago\n5 days ago\n\n · \n\nEasy Apply`,
    })
    expect(listedJob(card(1))).toMatchObject({
      id: '4100000001',
      address: 'https://www.linkedin.com/jobs/view/4100000001/',
      title: 'AI Engineer 1',
      company: 'Ostler and Reed',
      place: 'Pune (Hybrid)',
      pay: null,
      posted: '5 days ago',
      easy_apply: true,
    })
    const cards = (from: number, n: number) => Array.from({ length: n }, (_, i) => card(from + i))
    const r = reader({ 0: cards(1, 25), 25: cards(26, 25) }, '99+ results\n\nIndia\n\nHow')
    const out = await listJobs(r.c, r.browser, SEARCH, [String(4100000003)])
    expect(out).toMatchObject({ seen: 50, ended: 'enough' })
    expect(out.jobs).toHaveLength(49)
  })

  it('refuses the jobs of another place than the search asks for', async () => {
    const r = reader({ 0: many(1, 25) }, '99+ results\n\nUnited States\n\nHow')
    await expect(listJobs(r.c, r.browser, SEARCH, [])).rejects.toThrow(
      /searched United States, and that search asks for India/,
    )
  })

  it('reads up to the first job already known; a promoted one does not end it', async () => {
    const old = link(30)
    const first = [link(99, 'Promoted\n'), ...many(1, 23), old]
    const r = reader({ 0: first, 25: many(40, 25) })
    const out = await listJobs(r.c, r.browser, SEARCH, [
      old.href,
      'https://www.linkedin.com/jobs/view/4100000099/',
    ])
    expect(out).toMatchObject({ seen: 25, ended: 'known' })
    expect(out.jobs).toHaveLength(23)
    expect(r.asked).toHaveLength(1)
  })

  it('lists 50 jobs of a search in a day at most, the same ones again if asked again', async () => {
    const r = reader({ 0: many(1, 25), 25: many(26, 25), 50: many(51, 25) })
    const out = await listJobs(r.c, r.browser, SEARCH, [])
    expect(out).toMatchObject({ seen: 50, ended: 'enough' })
    expect(r.asked).toHaveLength(2)
    const again = await listJobs(r.c, r.browser, SEARCH, [])
    expect(again.jobs).toHaveLength(50)
    // others on the same search later that day wait for tomorrow
    const later = reader({ 0: many(60, 25) })
    later.set(r.cursor() ?? '')
    expect((await listJobs(later.c, later.browser, SEARCH, [])).jobs).toEqual([])
  })

  it('says when a page held no job it could read, and takes a search with none as none', async () => {
    const odd = reader({}, 'Jobs you may like')
    await expect(listJobs(odd.c, odd.browser, SEARCH, [])).rejects.toThrow(/may have changed/)
    const none = reader({}, 'No matching jobs found')
    expect(await listJobs(none.c, none.browser, SEARCH, [])).toMatchObject({ jobs: [], seen: 0 })
  })

  it('never gives a few of many as all there are, and reads 1,240 results as no empty search', async () => {
    expect(
      ['1,240 results', '99+ results', '0 results', '30 results · 2 new', 'Jobs'].map(resultsIn),
    ).toEqual([1240, 99, 0, 30, null])
    const few = reader({ 0: many(1, 1) }, 'backend developer in India\n1,240 results')
    await expect(listJobs(few.c, few.browser, SEARCH, [])).rejects.toThrow(
      /says that search has 1,240 jobs, and Alpha could read only 1 of/,
    )
    const unread = reader({}, '1,240 results')
    await expect(listJobs(unread.c, unread.browser, SEARCH, [])).rejects.toThrow(/may have changed/)
    // a search that has only a few is read as it is
    const small = reader({ 0: many(1, 3) }, '3 results')
    expect(await listJobs(small.c, small.browser, SEARCH, [])).toMatchObject({ seen: 3 })
  })

  it('reads nothing more of LinkedIn the day it shows a check page', async () => {
    const r = reader({ 0: many(1, 3) })
    const asks = {
      ...r.browser,
      scrollLinks: async () => {
        throw new Problem('www.linkedin.com asked whether a person is reading', 'blocked')
      },
    } as unknown as BrowserEngine
    await expect(listJobs(r.c, asks, SEARCH, [])).rejects.toMatchObject({ kind: 'blocked' })
    await expect(listJobs(r.c, r.browser, SEARCH, [])).rejects.toThrow(/until tomorrow/)
    await expect(readPosting(r.c, r.browser, '4100000001')).rejects.toThrow(/until tomorrow/)
    expect(r.asked).toEqual([])
    // the next day it reads again, and how far the connections had come is kept through it all
    const kept = JSON.stringify({ ...JSON.parse(r.cursor() ?? '{}'), whole: '2026-10-21' })
    expect(dayOf(kept, '2999-01-01')).toEqual({ whole: '2026-10-21', day: '2999-01-01' })
    expect(dayOf('whole:2026-10-21', '2026-12-12').whole).toBe('2026-10-21')
  })
})

describe('a LinkedIn posting', () => {
  it("takes LinkedIn's own offer above a posting for no pay (Kenil's 20 postings, 13 Dec)", () => {
    const text =
      'Fernleaf Systems\nBackend Developer\nIndia · 2 days ago\nTry Premium for £0\nAbout the job\nYou will build our ledger.'
    expect(
      postingOf('4100000001', { title: 'Backend Developer | Fernleaf Systems | LinkedIn', text })
        ?.pay,
    ).toBeNull()
  })

  it('gives its description and what stands above it', () => {
    const text = [
      'Fernleaf Systems',
      'Backend Developer',
      'Bengaluru, Karnataka, India · Reposted 3 days ago · 84 people clicked apply',
      '₹30L/yr - ₹45L/yr',
      'Hybrid',
      'About the job',
      'You will build our ledger in Go.',
      '',
      'Five years with Postgres.',
      'Set alert for similar jobs',
      'About the company',
    ].join('\n')
    expect(
      postingOf('4100000001', {
        title: '(3) Backend Developer | Fernleaf Systems | LinkedIn',
        text,
      }),
    ).toEqual({
      id: '4100000001',
      address: 'https://www.linkedin.com/jobs/view/4100000001/',
      title: 'Backend Developer',
      company: 'Fernleaf Systems',
      place: 'Bengaluru, Karnataka, India',
      posted: '3 days ago',
      pay: '₹30L/yr - ₹45L/yr',
      workplace: 'Hybrid',
      open: true,
      description: 'You will build our ledger in Go.\n\nFive years with Postgres.',
    })
    expect(() => postingOf('1', { title: '', text: 'Something else' })).toThrow(/no description/)
  })

  it('opens 100 in a day at most, and says the rest wait', async () => {
    const r = reader({})
    const day = new Date().toISOString().slice(0, 10)
    r.set(JSON.stringify({ day, opened: Array.from({ length: 99 }, (_, i) => String(i)) }))
    expect(await readPosting(r.c, r.browser, '4100000001')).toMatchObject({
      title: 'Backend Developer',
    })
    expect(await readPosting(r.c, r.browser, '4100000002')).toMatchObject({
      later: expect.stringMatching(/waits for tomorrow/),
    })
    expect(r.asked).toHaveLength(1)
    await expect(readPosting(r.c, r.browser, 'https://example.org/1')).rejects.toThrow(/not a job/)
  })
})
