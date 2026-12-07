// ui-rules M6 and M7: a workflow on its module's Workflows card, every workflow on Settings ›
// Workflows, and a step's panel, each drawn from the workflow's view (and the step's lines) alone.
import type { StepView, TextTableView, WorkflowView } from '@alpha/core/api'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Grouped } from './AllWorkflows.tsx'
import { keptWords } from './RulesText.tsx'
import { StepPage } from './StepPanel.tsx'
import { placeName } from './ui/link-status.tsx'
import { StepRows, Workflow } from './Workflows.tsx'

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
  description: 'Every morning, new jobs ranked and shortlisted.',
  module: { id: 'm_1', name: 'Job watch' },
  agent: null,
  state: 'on',
  needs: null,
  when: 'every day at 07:00',
  every: { every: 'day', at: '07:00' },
  next: '2026-12-07T07:00:00.000Z',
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
const steps = (w: WorkflowView) => html(createElement(StepRows, { w }))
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

describe('a workflow on its module’s Workflows card (ui-rules M6)', () => {
  it('is summary first: its name, its sentence, one line of its runs, and its steps as chips', () => {
    const at = card(view([SOURCE, RANK, SHORTLIST]))
    expect(at).toContain('>Find jobs<')
    expect(at).toContain('Every morning, new jobs ranked and shortlisted.')
    expect(at).toMatch(/Last run [^<]+</)
    expect(at).toContain('Next run ')
    // Paused only while it is
    expect(at).not.toContain('>Paused<')
    expect(card({ ...view([SOURCE]), state: 'paused' })).toContain('>Paused<')
    // each chip opens its step's panel, its number and its name alone
    const chips = [
      ...at.matchAll(
        /href="#\/automation\/sch_1\?step=(\d)"[^>]*>.*?tabular-nums">\d<\/span> ([^<]+)<\/span>/g,
      ),
    ]
    expect(chips.map((c) => [c[1], c[2]])).toEqual([
      ['1', 'Source jobs'],
      ['2', 'Rank jobs'],
      ['3', 'Shortlist'],
    ])
    expect(at).not.toContain('Script')
    // its steps wait for a click; its earlier runs live in Logs
    expect(at).not.toContain('5 of 6 read')
    expect(at).not.toContain('Earlier runs')
  })

  it('has no chip for a lone step bearing its own name; Run now and ⋮ wait for the pointer', () => {
    const lone = card({ ...view([step('Find jobs', {})]) })
    expect(lone).not.toContain('?step=')
    expect(card(view([step('Source jobs', {})]))).toContain('?step=1')
    expect(lone).toMatch(/group-hover\/row:opacity-100[^"]*"><button[^>]*>.*?Run now/)
  })

  it('says what it needs that is not there', () => {
    expect(card(view([SOURCE]))).not.toContain('Needs')
    expect(card({ ...view([SOURCE]), needs: 'Gmail connected' })).toContain(
      '>Needs Gmail connected<',
    )
  })

  it('says how far a run at work has got, on its one line', () => {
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
    expect(at).toMatch(/Running since [^<]*: Source jobs, 3 of 6 sources/)
  })

  it('opens its steps in order, numbered, each with one line of what it did, every count opening its rows', () => {
    const at = steps(view([SOURCE, SHORTLIST]))
    const counts: [string, string][] = [
      ['#/run/r_src?rows=done', '5 of 6 read'],
      ['#/run/r_src?rows=failed', '1 could not be read'],
      ['#/run/r_src?rows=added:t_jobs', '16 added to Jobs'],
      ['#/run/r_short?rows=outcome:Shortlist', '3 marked Shortlisted'],
    ]
    for (const [href, words] of counts)
      expect(at).toMatch(new RegExp(`href="${href.replace(/[?]/g, '\\?')}"[^>]*>${words}<`))
    // where its rows go next, opening that workflow
    expect(at).toMatch(/href="#\/automation\/sch_2"[^>]*>Shortlisted rows go on to Prepare</)
    expect(at).toContain('aria-label="Open Source jobs"')
  })

  it('says a row’s trouble in amber; red only for a step that failed', () => {
    const ok = steps(view([SOURCE, SHORTLIST]))
    expect(ok).toMatch(/class="[^"]*text-warn[^"]*"[^>]*>1 could not be read</)
    expect(ok).not.toMatch(/text-bad/)
    const failed = view(
      [SOURCE, step('Rank jobs', { last: ran('r_rank', { state: 'failed', words: 'It broke.' }) })],
      'stopped',
    )
    expect(steps(failed)).toMatch(/class="[^"]*text-bad[^"]*">Failed: It broke\.</)
    // its chip says so too
    expect(card(failed)).toMatch(
      /border-bad[^"]*"><span class="truncate"><span class="text-ink-3 tabular-nums">2</,
    )
  })

  it('says a step not come to Waiting, one never reached Not reached', () => {
    const working = steps(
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
    expect(working).toContain('Reading 3 of 6 sources')
    expect(working).toContain('>Waiting<')
    expect(steps(view([SOURCE, { ...SHORTLIST, last: null }], 'stopped'))).toContain(
      '>Not reached<',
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
    expect(at).not.toContain('Every morning, new jobs ranked and shortlisted.')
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

describe('a step’s panel (ui-rules M7)', () => {
  it('shows its groups in order, only those with something in them', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 1, RULES)
    const titles = [...at.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((m) => m[1])
    expect(titles).toEqual(['What it does', 'Rules', 'Last run'])
    expect(at).toContain('Step 2 of 3 of ')
    expect(at).toContain('After Source jobs')
    expect(at).toContain('Ask Alpha to change this step')
  })

  it('draws each outcome as a group saying what it does once, its lines their words alone', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 1, RULES)
    expect(at).toContain('A job that misses one is marked Not a fit.')
    expect(at).toMatch(/href="#\/run\/r_rank\?rows=outcome:Must%20have"[^>]*>4 marked last run</)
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

  it('says nothing marked where its last run marked none', () => {
    const at = panel(
      view([SOURCE, { ...RANK, last: ran('r_rank', { outcomes: {} }) }, SHORTLIST]),
      1,
      RULES,
    )
    expect(at).not.toContain('marked last run')
  })

  it('says what it adds or changes, from its last run', () => {
    const at = panel(view([SOURCE, RANK, SHORTLIST]), 0)
    expect(at).toContain('What it adds or changes')
    expect(at).toMatch(/href="#\/run\/r_src\?rows=added:t_jobs"[^>]*>16 added to Jobs</)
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

describe('when a workflow starts, said once (ui-rules M6; Kenil, 6 Dec)', () => {
  it('under its sentence, says its last run and its next, never its start again', () => {
    const at = card(view([SOURCE, RANK, SHORTLIST]))
    expect(at).not.toContain('Starts ')
    // its next run is where a start on the clock changes
    expect(at).toMatch(/data-tip="Double-click to change when it starts"[^>]*>Next run /)
  })
  it('with no sentence, says its start, which changes where it shows', () => {
    const at = card({ ...view([SOURCE, RANK, SHORTLIST]), description: '' })
    expect(at).toMatch(
      /data-tip="Double-click to change when it starts"[^>]*>Starts every day at 07:00</,
    )
    expect(at).toContain('Next run ')
  })
  it('names the workflow it comes after, under a sentence or after its start', () => {
    const from = {
      ...view([SHORTLIST]),
      comesFrom: [
        { step: 'Shortlist', outcome: 'Shortlist', workflow: { id: 'sch_0', name: 'Find jobs' } },
      ],
    }
    expect(card(from)).toMatch(
      /After <span><a href="#\/automation\/sch_0"[^>]*>Find jobs<\/a><\/span>, or by you/,
    )
    expect(card({ ...from, description: '' })).toMatch(
      /Starts every day at 07:00<\/button>, from <span><a href="#\/automation\/sch_0"/,
    )
  })
  it('leaves no dot where a piece says nothing', () => {
    const at = card({ ...view([SOURCE]), state: 'paused' })
    expect(at).not.toContain('Next run')
    expect(at.match(/ · /g)?.length ?? 0).toBe(0)
  })
})
