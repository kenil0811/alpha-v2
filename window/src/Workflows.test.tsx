// ui-rules M6 and M7: a workflow on its module's Workflows card and its own page, every workflow
// on Settings › Workflows, and a step's panel, each drawn from the workflow's view (and the step's
// lines) alone.
import type { StepView, TextTableView, WorkflowView } from '@alpha/core/api'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WorkflowTable } from './AllWorkflows.tsx'
import { keptWords } from './RulesText.tsx'
import { StepPage } from './StepPanel.tsx'
import { placeName } from './ui/link-status.tsx'
import { atWords } from './WorkflowDid.tsx'
import { RunLine, Workflow } from './Workflows.tsx'

const step = (name: string, more: Partial<StepView>): StepView => ({
  name,
  does: [`${name} does its work.`],
  kind: 'runs',
  asks: null,
  makes: null,
  reads: null,
  works: null,
  lines: null,
  outcomes: [],
  onlyFor: null,
  changes: [],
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
  before: false,
  copies: false,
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
const runLine = (w: WorkflowView, start = false) =>
  html(createElement(RunLine, { w, onChange: () => undefined, start }))
const table = (flows: WorkflowView[]) =>
  html(createElement(WorkflowTable, { flows, onChange: () => undefined }))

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

const chips = (at: string) =>
  [...at.matchAll(/href="#\/automation\/sch_1\?step=(\d)"[^>]*>(.*?)<\/a>/g)].map((c) => [
    c[1],
    (c[2] ?? '')
      .replace(/<[^>]+>/g, ' ')
      .trim()
      .replace(/\s+/g, ' '),
  ])
const WROTE = [
  { ...SOURCE, changes: [{ table: JOBS, adds: true, fields: [] }] },
  { ...RANK, changes: [{ table: JOBS, adds: false, fields: ['Fit', 'Score', 'About'] }] },
  { ...SHORTLIST, changes: [{ table: JOBS, adds: false, fields: ['Status'] }] },
]

describe('a workflow on its module’s Workflows card (ui-rules M6)', () => {
  it('is three short lines: its head, its sentence, its steps as chips; no runs while all is well', () => {
    const at = card(view(WROTE))
    expect(at).toMatch(/href="#\/automation\/sch_1"[^>]*>Find jobs</)
    expect(at).toMatch(
      /data-tip="Double-click to change when it starts"[^>]*>starts every day at 07:00</,
    )
    expect(at).toContain('>New jobs ranked and shortlisted.<')
    // each chip opens its step's panel, named by its name alone
    expect(chips(at).map((c) => c[0])).toEqual(['1', '2', '3'])
    // its runs are on its own page and in Logs
    for (const words of ['Last run', 'Next run', 'Running', 'Not run yet', 'Earlier runs'])
      expect(at).not.toContain(words)
    // what acts in a step is not said, nor what it did
    expect(at).not.toContain('Script')
    expect(at).not.toContain('16 new jobs')
    // Paused only while it is
    expect(at).not.toContain('>Paused<')
    expect(card({ ...view([SOURCE]), state: 'paused' })).toContain('>Paused<')
  })

  it('says on each chip what the step changes, from what its newest run wrote (rules W10)', () => {
    expect(chips(card(view(WROTE)))).toEqual([
      ['1', 'Source jobs Adds to Jobs'],
      ['2', 'Rank jobs Sets Fit, Score and About'],
      ['3', 'Shortlist Marks Shortlisted'],
    ])
    // until it has written anything, what it is made to do
    expect(chips(card(view([SOURCE, RANK, SHORTLIST])))).toEqual([
      ['1', 'Source jobs Reads 6 sources'],
      ['2', 'Rank jobs Marks Not a fit'],
      ['3', 'Shortlist Marks Shortlisted'],
    ])
    const APPS = { id: 't_apps', name: 'Applications' }
    const many = step('Prepare', {
      changes: [
        { table: APPS, adds: true, fields: [] },
        { table: JOBS, adds: false, fields: ['Fit', 'Score', 'About', 'Pay'] },
      ],
    })
    expect(chips(card(view([many, SOURCE])))[0]).toEqual([
      '1',
      'Prepare Adds to Applications, sets Fit, Score and 2 more',
    ])
  })

  it('says a line of its runs only while one needs the person, or is at work', () => {
    const stopped = card(STOPPED)
    const when = atWords('2026-12-06T07:00:00.000Z')
    expect(stopped).toMatch(
      new RegExp(
        `href="#/automation/sch_1\\?step=2" class="[^"]*text-warn[^"]*">Last run stopped at Rank jobs, ${when}<`,
      ),
    )
    const failed = view(
      [SOURCE, step('Rank jobs', { last: ran('r_rank', { state: 'failed', words: 'It broke.' }) })],
      'failed',
    )
    expect(card(failed)).toMatch(
      /step=2" class="[^"]*text-bad[^"]*">Last run failed at Rank jobs, /,
    )
    expect(card(view([SOURCE], 'failed'))).toMatch(
      /step=1" class="[^"]*text-bad[^"]*">Last run failed, /,
    )
    // a run at work says since when, and how far it has got only on its step's panel
    const running = card(
      view(
        [{ ...SOURCE, last: ran('r_src', { state: 'running', live: { done: 3, of: 6 } }) }],
        'running',
      ),
    )
    expect(running).toMatch(/role="status"[^>]*>Running since \d\d:\d\d</)
    expect(running).not.toContain('3 of 6')
    // a row that could not be read is said on its step's panel, not here
    expect(card(view([SOURCE, SHORTLIST]))).not.toMatch(/text-warn|text-bad/)
  })

  it('says what it waits on, opening that card (rules W6)', () => {
    const answer = card({ ...view([SOURCE]), next: null, waits: { on: 'answer', card: 'c_1' } })
    expect(answer).toMatch(/href="#\/card\/c_1" class="[^"]*text-warn[^"]*">Waits for your answer</)
    expect(card({ ...view([SOURCE]), next: null, waits: { on: 'yes', card: 'c_2' } })).toMatch(
      /href="#\/card\/c_2"[^>]*>Waits for your yes</,
    )
  })

  it('says a workflow kept from before workflows runs again once its module is rebuilt (rules W13)', () => {
    const before = {
      ...view([step('Give car reminders', {})]),
      name: 'Give car reminders',
      before: true,
      next: null,
      shown: null,
    }
    // and opens the change that rebuilds it
    const asks =
      /href="#\/new\/change\/[\w-]+\?tidy" class="[^"]*text-warn[^"]*">Runs again once Job watch is rebuilt</
    expect(card(before)).toMatch(asks)
    const line = runLine(before)
    expect(line).toMatch(asks)
    expect(line).not.toContain('Next run')
  })

  it('has no name on a lone step bearing its own, and no chip while it has nothing to say', () => {
    const quiet = card(view([step('Find jobs', {})]))
    expect(quiet).not.toContain('?step=')
    const did = card(
      view([
        step('Find jobs', { works: JOBS, changes: [{ table: JOBS, adds: true, fields: [] }] }),
      ]),
    )
    expect(chips(did)).toEqual([['1', 'Adds to Jobs']])
    expect(did.match(/>Find jobs</g)?.length).toBe(1)
    // a lone step with a name of its own keeps it
    expect(chips(card(view([step('Source jobs', {})])))).toEqual([['1', 'Source jobs']])
    // Run now and ⋮ wait for the pointer
    expect(quiet).toMatch(/group-hover\/row:opacity-100[^"]*"><button[^>]*>.*?Run now/)
  })

  it('says what it needs that is not there', () => {
    expect(card(view([SOURCE]))).not.toContain('Needs')
    expect(card({ ...view([SOURCE]), needs: 'Gmail connected' })).toContain(
      '>Needs Gmail connected<',
    )
  })
})

describe('a workflow’s own page (ui-rules M6)', () => {
  it('has one light line of its runs: its last run and its next, or what it waits on in its place', () => {
    const at = runLine(view([SOURCE]))
    expect(at).toMatch(/Last run [^<]+</)
    expect(at).toContain('Next run ')
    expect(runLine(STOPPED)).toMatch(/text-warn">, stopped at Rank jobs</)
    const answer = runLine({ ...view([SOURCE]), next: null, waits: { on: 'answer', card: 'c_1' } })
    expect(answer).toMatch(/href="#\/card\/c_1" class="[^"]*text-warn[^"]*">Waits for your answer</)
    expect(answer).not.toContain('Next run')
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
  ranks: false,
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

  it('is one small table: Workflow, Module, Starts, Last run and the switch, in the order given', () => {
    const at = table(flows)
    expect(
      [...at.matchAll(/<th[^>]*>(?:<span class="sr-only">)?([^<]+)</g)].map((m) => m[1]),
    ).toEqual(['Workflow', 'Module', 'Starts', 'Last run', 'On'])
    expect([...at.matchAll(/href="#\/automation\/([^"]+)"/g)].map((m) => m[1])).toEqual([
      'sch_1',
      'sch_2',
      'sch_9',
    ])
    // the module opens its Setup; an agent's own routine names the agent, opening it
    expect(at).toMatch(/href="#\/module\/m_1\/setup"[^>]*>Job watch</)
    expect(at).toMatch(/href="#\/agent\/a_1"[^>]*>Interviewer</)
    expect(at).toContain('>Every day at 07:00<')
    const ran = atWords('2026-12-06T07:00:00.000Z')
    expect(at).toContain(`>${ran.charAt(0).toUpperCase()}${ran.slice(1)}<`)
  })

  it('has nothing else on a row: its sentence, steps and Run now are on its page', () => {
    const at = table(flows)
    expect(at).not.toContain('New jobs ranked and shortlisted.')
    expect(at).not.toContain('steps')
    expect(at).not.toContain('Run now')
    expect(at).not.toContain('Setup ›')
    expect(at).not.toContain('>Paused<')
    expect(at).not.toContain('Not run yet')
    // the switch says on or paused
    expect([...at.matchAll(/role="switch" aria-checked="(true|false)"/g)].map((m) => m[1])).toEqual(
      ['true', 'false', 'true'],
    )
  })

  it('says a stopped run in amber, a failed one in red, and one at work since when', () => {
    expect(table([view([SOURCE], 'stopped')])).toMatch(/text-warn">, stopped</)
    expect(table([view([SOURCE], 'failed')])).toMatch(/text-bad">, failed</)
    expect(table([view([SOURCE], 'running')])).toMatch(/role="status"[^>]*>Running since /)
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

  it('opens the rows every count of its last run counts, and says where its rows went next', () => {
    const w = view([SOURCE, RANK, SHORTLIST])
    const at = [0, 1, 2].map((i) => panel(w, i, RULES)).join('')
    const counts: [string, string][] = [
      ['#/run/r_src?rows=done', '5 of 6 read'],
      ['#/run/r_src?rows=failed', '1 could not be read'],
      ['#/run/r_src?rows=added:t_jobs', '16 new jobs'],
      ['#/run/r_rank?rows=outcome:Must%20have', '4 marked Not a fit'],
      ['#/run/r_short?rows=outcome:Shortlist', '3 marked Shortlisted'],
    ]
    for (const [href, words] of counts)
      expect(at).toMatch(new RegExp(`href="${href.replace(/[?]/g, '\\?')}"[^>]*>${words}<`))
    expect(panel(w, 2)).toMatch(/href="#\/automation\/sch_2"[^>]*>passed on to Prepare</)
    const none = view([SOURCE, { ...SHORTLIST, last: ran('r_short', { outcomes: {} }) }])
    expect(panel(none, 1)).toMatch(/href="#\/automation\/sch_2"[^>]*>goes on to Prepare</)
  })

  it('says a row’s trouble in amber, red only for a step that failed', () => {
    const w = view([SOURCE, SHORTLIST])
    expect(panel(w, 0)).toMatch(/text-warn">1 could not be read</)
    expect(panel(w, 1)).not.toMatch(/text-bad/)
    const failed = view(
      [SOURCE, step('Rank jobs', { last: ran('r_rank', { state: 'failed', words: 'It broke.' }) })],
      'failed',
    )
    expect(panel(failed, 1)).toMatch(/text-bad">Failed: It broke\.</)
  })

  it('says how far a step at work has got', () => {
    const at = view(
      [
        step('Source jobs', {
          reads: { id: 't_src', name: 'Sources', on: 6, off: 0 },
          last: ran('r_src', { state: 'running', ended: null, live: { done: 3, of: 6 } }),
        }),
        { ...SHORTLIST, last: null },
      ],
      'running',
    )
    expect(panel(at, 0)).toContain('Reading 3 of 6 sources')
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
