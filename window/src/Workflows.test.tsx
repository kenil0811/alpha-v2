// ui-rules M6 and M7: a workflow on its module's Workflows card and its own page, every workflow
// on Settings › Workflows, and a step's panel, each drawn from the workflow's view (and the step's
// lines) alone.
import type { StepView, TextTableView, WorkflowView } from '@alpha/core/api'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Grouped } from './AllWorkflows.tsx'
import { keptWords } from './RulesText.tsx'
import { StepPage } from './StepPanel.tsx'
import { placeName } from './ui/link-status.tsx'
import { RunLine, StepTiles, Workflow } from './Workflows.tsx'

const step = (name: string, more: Partial<StepView>): StepView => ({
  name,
  does: [`${name} does its work.`],
  kind: 'runs',
  makes: null,
  reads: null,
  works: null,
  lines: null,
  outcomes: [],
  onlyFor: null,
  last: null,
  ...more,
})

const ran = (run: string, more: Partial<NonNullable<StepView['last']>>) => ({
  run,
  state: 'ok' as const,
  at: '2026-12-06T07:00:00.000Z',
  ended: '2026-12-06T07:03:00.000Z',
  words: null,
  live: null,
  list: null,
  wrote: [],
  outcomes: {},
  caught: {},
  task: null,
  again: false,
  ...more,
})

const JOBS = { id: 't_jobs', name: 'Jobs' }
const view = (
  steps: StepView[],
  state: 'ok' | 'running' | 'stopped' | 'failed' = 'ok',
): WorkflowView => ({
  id: 'sch_1',
  name: 'Find jobs',
  description: 'New jobs ranked and shortlisted.',
  module: { id: 'm_1', name: 'Job watch' },
  agent: null,
  state: 'on',
  needs: null,
  when: 'every day at 07:00',
  every: { every: 'day', at: '07:00' },
  next: '2026-12-07T07:00:00.000Z',
  waits: null,
  running: state === 'running',
  steps,
  shown: {
    id: 'r_1',
    state,
    at: '2026-12-06T07:00:00.000Z',
    ended: null,
    words: null,
    alone: null,
  },
  earlier: [
    {
      id: 'r_1',
      state,
      at: '2026-12-06T07:00:00.000Z',
      ended: null,
      words: null,
      stoppedAt: state === 'stopped' ? 'Rank jobs' : null,
      did: { added: 16, failed: 1, marked: { Shortlisted: 3 } },
      took: [],
    },
  ],
  more: false,
  leadsTo: [
    { step: 'Shortlist', outcome: 'Shortlist', workflow: { id: 'sch_2', name: 'Prepare' } },
  ],
  comesFrom: [],
})

const SOURCE = step('Source jobs', {
  reads: { id: 't_src', name: 'Sources', on: 5, off: 1 },
  last: ran('r_src', {
    list: { of: 6, done: 5, failed: 1, left: 0 },
    wrote: [{ ...JOBS, added: 16, changed: 0, fields: [] }],
  }),
})
const SHORTLIST = step('Shortlist', {
  works: JOBS,
  outcomes: [{ name: 'Shortlist', does: 'Marks it.', sets: { Status: 'Shortlisted' } }],
  last: ran('r_short', { outcomes: { Shortlist: 3 } }),
})
const html = (el: Parameters<typeof renderToString>[0]) =>
  renderToString(el).replaceAll('<!-- -->', '')
const card = (w: WorkflowView) => html(createElement(Workflow, { w, onChange: () => undefined }))
const tiles = (w: WorkflowView) => html(createElement(StepTiles, { w }))
const runLine = (w: WorkflowView, start = false) =>
  html(createElement(RunLine, { w, onChange: () => undefined, start }))
const grouped = (flows: WorkflowView[]) =>
  html(createElement(Grouped, { flows, onChange: () => undefined }))

const RANK = step('Rank jobs', {
  works: JOBS,
  lines: { id: 't_rules', name: 'Search rules', headings: ['Must have'], count: 2 },
  outcomes: [
    {
      name: 'Must have',
      does: 'A job that misses one is marked Not a fit.',
      sets: { Fit: 'Not a fit' },
    },
  ],
  last: ran('r_rank', { outcomes: { 'Must have': 4 }, caught: { pay: 3 } }),
})

const STOPPED = view(
  [
    SOURCE,
    { ...RANK, last: ran('r_rank', { state: 'stopped', outcomes: {} }) },
    { ...SHORTLIST, last: null },
  ],
  'stopped',
)

describe('a workflow on its module’s Workflows card (ui-rules M6)', () => {
  it('is its head line, one line of its runs, then its steps as tiles; its sentence is on its page', () => {
    const at = card(view([SOURCE, RANK, SHORTLIST]))
    expect(at).toMatch(/href="#\/automation\/sch_1"[^>]*>Find jobs</)
    expect(at).toMatch(
      /data-tip="Double-click to change when it starts"[^>]*>starts every day at 07:00</,
    )
    expect(at).toMatch(/Last run [^<]+</)
    expect(at).toContain('Next run ')
    expect(at).not.toContain('New jobs ranked and shortlisted.')
    // Paused only while it is
    expect(at).not.toContain('>Paused<')
    expect(card({ ...view([SOURCE]), state: 'paused' })).toContain('>Paused<')
    // each tile opens its step's panel, named by its number and its name
    const names = [...at.matchAll(/href="#\/automation\/sch_1\?step=(\d)"[^>]*>([^<]+)</g)]
    expect(names.map((c) => [c[1], c[2]])).toEqual([
      ['1', '1 Source jobs'],
      ['2', '2 Rank jobs'],
      ['3', '3 Shortlist'],
    ])
    // what acts in a step is not said; its earlier runs live in Logs
    expect(at).not.toContain('Script')
    expect(at).not.toContain('Earlier runs')
  })

  it('says on each tile what the step uses and what it did, every count opening its rows', () => {
    const at = tiles(view([SOURCE, RANK, SHORTLIST]))
    for (const uses of ['6 sources · 1 switched off', '2 lines', 'Marks Shortlisted'])
      expect(at).toContain(`>${uses}<`)
    const counts: [string, string][] = [
      ['#/run/r_src?rows=done', '5 of 6 read'],
      ['#/run/r_src?rows=failed', '1 could not be read'],
      ['#/run/r_src?rows=added:t_jobs', '16 new jobs'],
      ['#/run/r_rank?rows=outcome:Must%20have', '4 marked Not a fit'],
      ['#/run/r_short?rows=outcome:Shortlist', '3 marked Shortlisted'],
    ]
    for (const [href, words] of counts)
      expect(at).toMatch(new RegExp(`href="${href.replace(/[?]/g, '\\?')}"[^>]*>${words}<`))
    // where its rows went next, opening that workflow
    expect(at).toMatch(/href="#\/automation\/sch_2"[^>]*>passed on to Prepare</)
    expect(tiles(view([SOURCE, { ...SHORTLIST, last: ran('r_short', { outcomes: {} }) }]))).toMatch(
      /href="#\/automation\/sch_2"[^>]*>goes on to Prepare</,
    )
  })

  it('says a row’s trouble in amber, red only for a step that failed', () => {
    const ok = tiles(view([SOURCE, SHORTLIST]))
    expect(ok).toMatch(/text-warn">1 could not be read</)
    expect(ok).not.toMatch(/text-bad/)
    const failed = view(
      [SOURCE, step('Rank jobs', { last: ran('r_rank', { state: 'failed', words: 'It broke.' }) })],
      'failed',
    )
    expect(tiles(failed)).toMatch(/text-bad">Failed: It broke\.</)
    expect(card(failed)).toMatch(/text-bad">, failed at Rank jobs</)
  })

  it('leaves a step the run never came to quiet, its run line saying once where it stopped', () => {
    const at = card(STOPPED)
    expect(at).toMatch(/text-warn">, stopped at Rank jobs</)
    expect(at).toMatch(/step=3" class="[^"]*text-ink-3[^"]*">3 Shortlist</)
    expect(at).toContain('>Marks Shortlisted<')
    expect(at).not.toContain('3 marked Shortlisted')
    expect(at).not.toContain('Not reached')
    expect(at).not.toContain('Waiting')
    // its tile does not say Stopped again; the step's panel, with no run line, does
    expect(at).not.toContain('>Stopped<')
    expect(panel(STOPPED, 1, RULES)).toContain('>Stopped<')
    const left = view(
      [
        {
          ...SOURCE,
          last: ran('r_src', { state: 'stopped', list: { of: 5, done: 0, failed: 0, left: 5 } }),
        },
        RANK,
      ],
      'stopped',
    )
    expect(tiles(left)).toMatch(/text-warn">5 left for the next run</)
    expect(tiles(left)).not.toContain('0 of 5 read')
    expect(panel(left, 0)).toContain('>Stopped, 5 left for the next run<')
  })

  it('says since when a run is at work, and how far it has got on the step at work', () => {
    const at = card(
      view(
        [
          step('Source jobs', {
            reads: { id: 't_src', name: 'Sources', on: 6, off: 0 },
            last: ran('r_src', { state: 'running', ended: null, live: { done: 3, of: 6 } }),
          }),
          { ...SHORTLIST, last: null },
        ],
        'running',
      ),
    )
    // how far it has got is said once, on the step at work
    expect(at).toMatch(/Running since \d\d:\d\d</)
    expect(at.match(/3 of 6 sources/g)?.length).toBe(1)
    expect(at).toContain('Reading 3 of 6 sources')
    expect(at).not.toContain('Waiting')
  })

  it('has no name on a lone step bearing its own, and no tile while it has nothing to say', () => {
    const quiet = card(view([step('Find jobs', {})]))
    expect(quiet).not.toContain('?step=')
    const did = card(
      view([
        step('Find jobs', {
          works: JOBS,
          last: ran('r_x', { wrote: [{ ...JOBS, added: 2, changed: 0, fields: [] }] }),
        }),
      ]),
    )
    expect(did).toMatch(/href="#\/automation\/sch_1\?step=1"[^>]*>Each job</)
    expect(did).toContain('>2 new jobs<')
    expect(did.match(/>Find jobs</g)?.length).toBe(1)
    // a lone step with a name of its own keeps it
    expect(card(view([step('Source jobs', {})]))).toMatch(/\?step=1"[^>]*>Source jobs</)
    // Run now and ⋮ wait for the pointer
    expect(quiet).toMatch(/group-hover\/row:opacity-100[^"]*"><button[^>]*>.*?Run now/)
  })

  it('says what it needs that is not there', () => {
    expect(card(view([SOURCE]))).not.toContain('Needs')
    expect(card({ ...view([SOURCE]), needs: 'Gmail connected' })).toContain(
      '>Needs Gmail connected<',
    )
  })

  it('says what it waits on in place of its next run, opening that card (rules W6)', () => {
    const answer = card({ ...view([SOURCE]), next: null, waits: { on: 'answer', card: 'c_1' } })
    expect(answer).toMatch(/href="#\/card\/c_1" class="text-warn[^"]*">Waits for your answer</)
    expect(answer).not.toContain('Next run')
    expect(card({ ...view([SOURCE]), next: null, waits: { on: 'yes', card: 'c_2' } })).toMatch(
      /href="#\/card\/c_2"[^>]*>Waits for your yes</,
    )
  })
})

const line = (key: string, words: string, held: 'check' | 'judged' | 'term', reading: string) => ({
  key,
  under: 'Must have',
  words,
  whose: 'yours' as const,
  read: true,
  why: null,
  held,
  reading,
  measured: true,
  found: null,
  offered: null,
  kit: null,
})
const RULES: TextTableView = {
  id: 't_rules',
  name: 'Search rules',
  about: null,
  judge: true,
  headings: [
    {
      under: 'Must have',
      lines: [
        line('pay', 'Pay is at least 70000', 'check', 'Pay, at least 70,000'),
        line(
          'kind',
          'A company I would enjoy',
          'judged',
          'Alpha judges this on its own, from each row’s own words',
        ),
      ],
      steps: [{ workflow: { id: 'sch_1', name: 'Find jobs' }, step: 'Rank jobs', index: 1 }],
    },
  ],
}
const panel = (w: WorkflowView, index: number, lines?: TextTableView) =>
  html(createElement(StepPage, { w, index, lines, version: 0, onChange: () => undefined }))

describe('Settings › Workflows (ui-rules M6, I1)', () => {
  const routine: WorkflowView = {
    ...view([step('A short interview', { kind: 'wakes' })]),
    id: 'sch_9',
    name: 'A short interview',
    module: null,
    agent: { id: 'a_1', name: 'Interviewer' },
    shown: null,
  }
  const flows = [
    view([SOURCE, RANK, SHORTLIST]),
    { ...view([step('Prepare', {})]), id: 'sch_2', name: 'Prepare', state: 'paused' as const },
    routine,
  ]

  it('groups them by module, then by agent, each group named once with Setup ›', () => {
    const at = grouped(flows)
    expect([...at.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1])).toEqual([
      'Job watch',
      'Interviewer',
    ])
    expect(at).toMatch(/href="#\/module\/m_1\/setup"[^>]*>Setup ›</)
    expect(at).toMatch(/href="#\/agent\/a_1"[^>]*>Setup ›</)
  })

  it('is a line each: its name opening its page, how it starts and its last run', () => {
    const at = grouped(flows)
    expect(at).toMatch(/href="#\/automation\/sch_1"[^>]*>Find jobs</)
    expect(at).toMatch(/3 steps<\/span>.*Every day at 07:00<\/span>.*Last run /)
    expect(at).toMatch(/href="#\/automation\/sch_9"[^>]*>A short interview</)
    expect(at).toContain('Not run yet')
    // one step: no count; its sentence and its steps are on its page
    expect(at).not.toContain('1 steps')
    expect(at).not.toContain('New jobs ranked and shortlisted.')
    expect(at).not.toContain('?step=')
    // the switch says paused; Run now and ⋮ wait for the pointer
    expect(at).not.toContain('>Paused<')
    expect(at).toMatch(/group-hover\/row:opacity-100[^"]*"><button[^>]*>.*?Run now/)
  })

  it('says a stopped run in amber, a failed one in red, and what it needs', () => {
    const stopped = grouped([view([SOURCE], 'stopped')])
    expect(stopped).toMatch(/text-warn">, stopped</)
    const failed = grouped([view([SOURCE], 'failed')])
    expect(failed).toMatch(/text-bad">, failed</)
    expect(grouped([{ ...view([SOURCE]), needs: 'Gmail connected' }])).toMatch(
      /text-warn">Needs Gmail connected</,
    )
  })
})

const panelTitles = (at: string) =>
  [...at.matchAll(/<h3 class="shrink-0 font-semibold[^"]*">([^<]+)<\/h3>/g)].map((m) => m[1])

describe('a step’s panel (ui-rules M7)', () => {
  it('is one column with no card in it: which step of which workflow, then its parts in order', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 1, RULES)
    expect(at).toMatch(/Step 2 of <a href="#\/automation\/sch_1"[^>]*>Find jobs</)
    expect(panelTitles(at)).toEqual(['What it does', 'Rules', 'Last run'])
    expect(at).not.toMatch(/<(section|div)[^>]*class="rounded-lg border border-line/)
    expect(at).not.toContain('<h2')
    expect(at).toContain('Ask Alpha to change this step')
    expect(panel(view([step('Find jobs', {})]), 0)).toMatch(/In <a href="#\/automation\/sch_1"/)
  })

  it('names the rows it reads and opens their table', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 0)
    expect(panelTitles(at)).toEqual(['What it does', 'Reads from', 'Adds to', 'Last run'])
    expect(at).toContain('>6 sources<')
    expect(at).toMatch(/href="#\/table\/t_src"[^>]*>Open Sources</)
  })

  it('draws each outcome as a group saying what it does once, its lines their words alone', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 1, RULES)
    expect(at).toContain('>2 lines<')
    expect(at.match(/A job that misses one is marked Not a fit\./g)?.length).toBe(1)
    // the one tag a line wears is Alpha judges; a check is said by no tag
    expect(at).toMatch(/Pay is at least 70000<\/button><\/div>/)
    expect(at).toMatch(/A company I would enjoy<\/button><span[^>]*>Alpha judges</)
    expect(at).not.toContain('>Check<')
    // what a line caught is not said (Kenil, 6 Dec), nor any none
    expect(at).not.toContain('Caught')
    expect(at).not.toContain('None marked')
    // how Alpha read it is said once, when it is kept, never on the line
    expect(at).not.toContain('Pay, at least 70,000')
  })

  it('says what its last run did once, under Last run', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 1, RULES)
    expect(at.match(/4 marked Not a fit/g)?.length).toBe(1)
    expect(at).toMatch(/href="#\/run\/r_rank\?rows=outcome:Must%20have"[^>]*>4 marked Not a fit</)
    expect(at).not.toContain('marked last run')
  })

  it('says the tables it adds to and the fields it changes, a line each', () => {
    const src = panel(view([SOURCE, RANK, SHORTLIST]), 0)
    expect(src).toMatch(/Adds to<\/h3><span[^>]*><span><span><a href="#\/table\/t_jobs"[^>]*>Jobs</)
    expect(src.match(/16 new jobs/g)?.length).toBe(1)
    const scored = {
      ...RANK,
      last: ran('r_rank', {
        outcomes: { 'Must have': 4 },
        wrote: [
          {
            ...JOBS,
            added: 0,
            changed: 16,
            fields: [
              { name: 'Score', rows: 16 },
              { name: 'Fit', rows: 4 },
            ],
          },
        ],
      }),
    }
    const at = panel(view([SOURCE, scored, SHORTLIST]), 1, RULES)
    expect(at).toMatch(/Score and Fit in <a href="#\/table\/t_jobs"[^>]*>Jobs</)
    // the field an outcome sets is said by its count
    expect(at).toMatch(/>Score set on 16 jobs</)
    expect(at).toContain('>4 marked Not a fit<')
  })

  it('says once where the run stopped before it', () => {
    const at = panel(STOPPED, 2)
    expect(at).toContain('The run stopped at Rank jobs, before this step.')
    expect(at.match(/stopped/g)?.length).toBe(1)
  })
})

// how Alpha read a line is said once, at the foot, when it is kept (L42)
describe('a line kept', () => {
  it('says how Alpha read it', () => {
    expect(keptWords(line('pay', 'Pay is at least 70000', 'check', 'Pay, at least 70,000'))).toBe(
      'Kept, read as: Pay, at least 70,000.',
    )
    expect(
      keptWords(line('kind', 'A company I would enjoy', 'judged', 'Alpha judges this on its own')),
    ).toBe('Kept. Alpha judges this on its own.')
    expect(
      keptWords({
        ...line('x', 'Something', 'check', ''),
        read: false,
        reading: null,
        why: 'No field holds it.',
      }),
    ).toBe('Kept; Alpha could not read it into a check: No field holds it.')
  })
})

describe('where a workflow’s link goes (ui-rules M6)', () => {
  it('says Workflow at the window’s foot, never the address’s automation', () => {
    expect(placeName('#/automation/a_1?step=2', '2 Write the cover note')).toBe(
      'Workflow: 2 Write the cover note',
    )
    expect(placeName('#/automation/a_1', 'Find jobs')).toBe('Workflow: Find jobs')
    expect(placeName('#/settings/workflows')).toBe('Settings › Workflows')
  })
})

describe('when a workflow starts, said once (ui-rules M6; Kenil, 8 Dec)', () => {
  it('on the card, on its head line alone, changed there', () => {
    const at = card(view([SOURCE, RANK, SHORTLIST]))
    expect(at.match(/every day at 07:00/g)?.length).toBe(1)
    expect(at).not.toContain('Starts ')
  })
  it('says a start not on the clock in words alone', () => {
    const at = card({
      ...view([SHORTLIST]),
      when: 'when a job becomes Shortlisted',
      every: null,
      next: null,
    })
    expect(at).toContain('>starts when a job becomes Shortlisted<')
    expect(at).not.toContain('data-tip="Double-click to change when it starts"')
  })
  it('on its own page, first on its run line', () => {
    expect(runLine(view([SOURCE]), true)).toMatch(
      /data-tip="Double-click to change when it starts"[^>]*>Starts every day at 07:00<.* · .*Last run .* · .*Next run /,
    )
  })
  it('leaves no dot where a piece says nothing', () => {
    const at = runLine({ ...view([SOURCE]), state: 'paused' })
    expect(at).not.toContain('Next run')
    expect(at.match(/ · /g)?.length ?? 0).toBe(0)
  })
})
