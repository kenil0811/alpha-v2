// A module's workflows (docs/rules.md, W1-W7), on a made-up kit, Job watch: Find jobs reads its
// sources one by one, ranks the jobs they added and shortlists the best; Prepare an application
// starts when a job becomes Shortlisted, whoever shortlisted it.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { checkKit } from '@alpha/kit-sdk'
import { automations, setAutomationState } from '../modules/automations.ts'
import { keep } from '../modules/keep.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { all, one } from '../world/db.ts'
import type { Module } from '../world/shape/index.ts'
import { rule } from './rule.ts'
import { KITS, type RuleWorld } from './world.ts'

const runnerIn = (w: RuleWorld) =>
  new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, { owner: w.user.id })

const jobsOf = (w: RuleWorld): Module => w.table('Jobs').module

function workflow(w: RuleWorld, name: string) {
  const a = automations(w.world, jobsOf(w).id).find((x) => x.name === name)
  if (!a) throw new Error(`Job watch has no workflow ${name}.`)
  return a
}

// The person's own rows and values, typed in the window.
async function personAdds(w: RuleWorld, table: string, values: Record<string, unknown>) {
  const r = await w.post(`/api/tables/${w.table(table).id}/rows`, { values })
  if (r.status !== 200) throw new Error(`The person's row was refused: ${JSON.stringify(r.body)}`)
  return String(r.body.id)
}
async function personSets(w: RuleWorld, row: string, field: string, value: unknown) {
  await w.personSets({ table: 'Jobs', row, key: null, field }, value)
}

const source = (w: RuleWorld, name: string, lists: string) =>
  personAdds(w, 'Sources', { Name: name, Kind: 'Board', Lists: lists })

const run = (w: RuleWorld, name: string, options: { from?: { run: string; step: number } } = {}) =>
  runnerIn(w).runAutomation(
    workflow(w, name),
    { user: w.user.id, turn: null },
    {},
    { asked: true, ...options },
  )

// A run's steps, in the order they ran: each step's name, state and the rows it kept.
function stepsOf(w: RuleWorld, run: string) {
  return all<{ step: string; state: string; data: string }>(
    w.world.db,
    'SELECT step, state, data FROM runs WHERE parent = ? ORDER BY started_at, rowid',
    run,
  ).map((r) => ({
    step: r.step,
    state: r.state,
    rows: (JSON.parse(r.data) as { rows?: { name: string; ok: boolean | null; error?: string }[] })
      .rows,
  }))
}

const jobNamed = (w: RuleWorld, title: string) =>
  w.world.records.list(w.table('Jobs').id).find((r) => w.value('Jobs', r.id, 'Title') === title)
    ?.id ?? ''

const applications = (w: RuleWorld, title: string) =>
  w.world.records
    .list(w.table('Applications').id)
    .filter((r) => w.value('Applications', r.id, 'Job') === title).length

// The kit's rank step, made to fail, and as it ships.
const RANK = join(KITS.jobs, 'scripts', 'rank.js')
function breakRank(w: RuleWorld) {
  writeFileSync(
    join(jobsOf(w).dir, 'scripts', 'rank.js'),
    "export default async () => { throw new Error('the ranking broke') }\n",
  )
}
function mendRank(w: RuleWorld) {
  cpSync(RANK, join(jobsOf(w).dir, 'scripts', 'rank.js'))
}

// A workflow kept in Job watch, as the model's keep would: refused, with its words.
async function keepRefused(w: RuleWorld, file: string, text: string): Promise<string> {
  return keep(w.world, jobsOf(w), `workflows/${file}`, text, {
    actor: { kind: 'alpha' },
    user: w.user.id,
  }).then(
    () => '',
    (err: Error) => err.message,
  )
}

// The kit, with one workflow of its own beside its own, as `pnpm kit check` sees it.
function kitChecked(file: string, text: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'alpha-kit-'))
  try {
    cpSync(KITS.jobs, dir, { recursive: true })
    writeFileSync(join(dir, 'workflows', file), text)
    return checkKit(dir).join(' ')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const front = (lines: string) =>
  `---\nname: Odd\ntrigger: { every: day, at: '07:00' }\n${lines}---\nOdd.\n`

rule('W1', 'a step names what does it, a workflow none of its own, and no step name twice', {
  world: [['jobs']],
  cases: {
    'refused at keep and by the kit check, each saying why': async (w) => {
      const bad = {
        'two things': front(
          'steps:\n  - name: Both\n    does: Ranks.\n    runs: { script: scripts/rank.js }\n    makes: { tab: Notes, on: Jobs, from: [Jobs] }\n',
        ),
        nothing: front('steps:\n  - name: Idle\n    does: Waits.\n'),
        'its own': front(
          'runs: { script: scripts/rank.js }\nsteps:\n  - name: Rank\n    does: Ranks.\n    runs: { script: scripts/rank.js }\n',
        ),
        'no steps': front('steps: []\n'),
        twice: front(
          'steps:\n  - name: Rank\n    does: Ranks.\n    runs: { script: scripts/rank.js }\n  - name: Rank\n    does: Ranks again.\n    runs: { script: scripts/rank.js }\n',
        ),
      }
      const said: string[] = []
      for (const text of Object.values(bad)) {
        const kept = await keepRefused(w, 'odd.md', text)
        const checked = kitChecked('odd.md', text)
        if (!kept || !checked) return false
        said.push(kept, checked)
      }
      const fine = await keepRefused(
        w,
        'odd.md',
        front('steps:\n  - name: Rank\n    does: Ranks.\n    runs: { script: scripts/rank.js }\n'),
      )
      return (
        fine === '' &&
        said.some((s) => /makes a tab does only that/.test(s)) &&
        said.some((s) => /runs a script, makes a tab or wakes an agent/.test(s)) &&
        said.some((s) => /same name/.test(s)) &&
        kitChecked('nothing-odd.md', '') !== '' &&
        checkKit(KITS.jobs).length === 0
      )
    },
  },
})

rule('W2', 'what a step and a start name is there', {
  world: [['jobs']],
  cases: {
    'a missing table, heading or choice is refused at keep and by the kit check, named': async (
      w,
    ) => {
      const bad: [string, RegExp][] = [
        [
          front(
            'steps:\n  - name: Read\n    does: Reads.\n    reads: Jobs\n    runs: { script: scripts/source.js }\n',
          ),
          /reads Jobs, which is not a setup table/,
        ],
        [
          front(
            'steps:\n  - name: Rank\n    does: Ranks.\n    on: Jobs\n    runs: { script: scripts/rank.js }\n    lines: { table: Search rules, headings: [Nice to have] }\n',
          ),
          /heading Nice to have, which it does not have/,
        ],
        [
          front(
            'steps:\n  - name: Rank\n    does: Ranks.\n    on: Openings\n    runs: { script: scripts/rank.js }\n',
          ),
          /works on Openings, which the module has no table called/,
        ],
        [
          front(
            'steps:\n  - name: Pick\n    does: Picks.\n    on: Jobs\n    runs: { script: scripts/shortlist.js }\n    outcomes:\n      - { name: Pick, does: Picks it., sets: { Status: Picked } }\n',
          ),
          /sets Jobs's Status to Picked, which is not one of the choices/,
        ],
        [
          '---\nname: Odd\ntrigger: { becomes: Hired, in: Jobs }\nsteps:\n  - name: Open\n    does: Opens.\n    runs: { script: scripts/open.js }\n---\nOdd.\n',
          /becomes Hired, which no choice field of Jobs offers/,
        ],
      ]
      for (const [text, words] of bad) {
        const kept = await keepRefused(w, 'odd.md', text)
        const checked = kitChecked('odd.md', text)
        if (!words.test(kept) || !words.test(checked)) return false
      }
      return true
    },
  },
})

rule('W3', 'steps run in order, and a step that fails stops its run', {
  world: [['jobs']],
  // runs a workflow's scripts several times over: slower while every test file runs
  timeout: 30_000,
  cases: {
    'Rank failing: Source ran first, Shortlist never starts': async (w) => {
      await source(w, 'Made-up board', 'Data analyst, Office manager')
      breakRank(w)
      const out = await run(w, 'Find jobs')
      const steps = stepsOf(w, out.id)
      return (
        out.state === 'failed' &&
        /stopped at Rank jobs/.test(out.words) &&
        steps.map((s) => `${s.step} ${s.state}`).join(', ') ===
          'Source jobs ok, Rank jobs failed' &&
        w.value('Jobs', jobNamed(w, 'Data analyst'), 'Status') == null
      )
    },
    'all well: each step after the one before, the run ok': async (w) => {
      await source(w, 'Made-up board', 'Data analyst, Office manager')
      const out = await run(w, 'Find jobs')
      return (
        out.state === 'ok' &&
        stepsOf(w, out.id)
          .map((s) => `${s.step} ${s.state}`)
          .join(', ') === 'Source jobs ok, Rank jobs ok, Shortlist ok'
      )
    },
  },
})

rule('W4', 'a row of a step’s list that fails does not stop the step', {
  world: [['jobs']],
  // runs a workflow's scripts several times over: slower while every test file runs
  timeout: 30_000,
  cases: {
    'a source that is down is named, the rest read; one switched off is passed by': async (w) => {
      await source(w, 'Made-up board', 'Data analyst, Office manager')
      await source(w, 'Quiet board', 'down')
      const off = await source(w, 'Old board', 'Data engineer')
      const switched = await w.post(`/api/rows/${off}/switch`, { on: false })
      const out = await run(w, 'Find jobs')
      const read = stepsOf(w, out.id)[0]
      const rows = read?.rows ?? []
      return (
        switched.status === 200 &&
        out.state === 'ok' &&
        read?.state === 'ok' &&
        rows.length === 2 &&
        rows.some((r) => r.name === 'Made-up board' && r.ok === true) &&
        rows.some(
          (r) => r.name === 'Quiet board' && r.ok === false && /did not answer/.test(r.error ?? ''),
        ) &&
        !rows.some((r) => r.name === 'Old board') &&
        !!jobNamed(w, 'Data analyst') &&
        !jobNamed(w, 'Data engineer')
      )
    },
    'the step fails only when no row could be read': async (w) => {
      await source(w, 'Quiet board', 'down')
      await source(w, 'Closed board', 'down')
      const out = await run(w, 'Find jobs')
      const steps = stepsOf(w, out.id)
      return (
        out.state === 'failed' &&
        steps.length === 1 &&
        steps[0]?.state === 'failed' &&
        (steps[0]?.rows ?? []).every((r) => r.ok === false)
      )
    },
  },
})

rule('W5', 'what a step added and changed is read from the journal’s lines of its own run', {
  world: [['jobs']],
  // runs a workflow's scripts several times over: slower while every test file runs
  timeout: 30_000,
  cases: {
    'Rank works on the jobs Source landed in this run, never on one already there': async (w) => {
      // a data job the person typed before: not this run's, so never ranked or shortlisted
      const before = await personAdds(w, 'Jobs', { Title: 'Data scientist' })
      await source(w, 'Made-up board', 'Data analyst, Office manager')
      const out = await run(w, 'Find jobs')
      const analyst = jobNamed(w, 'Data analyst')
      // the run's lines are its steps' lines: what it wrote is what Revert would take back
      const lines = w.world.lines({ run: out.id, kinds: ['landed'] })
      return (
        out.state === 'ok' &&
        w.value('Jobs', analyst, 'Score') === 3 &&
        w.value('Jobs', analyst, 'Status') === 'Shortlisted' &&
        w.value('Jobs', jobNamed(w, 'Office manager'), 'Score') === 1 &&
        w.value('Jobs', before, 'Score') == null &&
        w.value('Jobs', before, 'Status') == null &&
        lines.length === 3
      )
    },
    'a step’s words claiming rows hand none': async (w) => {
      await source(w, 'Made-up board', 'Office manager')
      writeFileSync(
        join(jobsOf(w).dir, 'scripts', 'source.js'),
        "export default async () => ({ words: 'Added Data analyst to Jobs.', added: ['Data analyst'] })\n",
      )
      const out = await run(w, 'Find jobs')
      const ranked = stepsOf(w, out.id).find((s) => s.step === 'Rank jobs')
      const said = one<{ words: string }>(
        w.world.db,
        "SELECT words FROM runs WHERE parent = ? AND step = 'Rank jobs'",
        out.id,
      )
      return out.state === 'ok' && ranked?.state === 'ok' && /0 ranked/.test(said?.words ?? '')
    },
  },
})

rule('W6', 'Run again from a step runs that step and those after it', {
  world: [['jobs']],
  // runs a workflow's scripts several times over: slower while every test file runs
  timeout: 30_000,
  cases: {
    'handed what the earlier steps did in the run that stopped': async (w) => {
      await source(w, 'Made-up board', 'Data analyst, Office manager')
      breakRank(w)
      const stopped = await run(w, 'Find jobs')
      mendRank(w)
      const again = await runnerIn(w).retry(workflow(w, 'Find jobs').id, {
        user: w.user.id,
        turn: null,
      })
      return (
        stopped.state === 'failed' &&
        again.state === 'ok' &&
        stepsOf(w, again.id)
          .map((s) => s.step)
          .join(', ') === 'Rank jobs, Shortlist' &&
        w.value('Jobs', jobNamed(w, 'Data analyst'), 'Status') === 'Shortlisted'
      )
    },
    'the card a stopped workflow opens names its step, and its yes hands what each run did': async (
      w,
    ) => {
      await source(w, 'Made-up board', 'Data analyst')
      breakRank(w)
      const a = workflow(w, 'Find jobs')
      setAutomationState(w.world, a.id, 'on', w.user.id)
      const runner = runnerIn(w)
      const day = Date.parse('2026-12-07T09:00:00Z')
      // the second run adds nothing new: the job the first added is carried to its Rank
      await runner.runDue(day)
      await runner.runDue(day + 60_000)
      const card = all<{ options: string; words: string }>(
        w.world.db,
        "SELECT options, words FROM cards WHERE json_extract(call, '$.tool') = 'run_again'",
      )[0]
      mendRank(w)
      const again = await runner.retry(a.id, { user: w.user.id, turn: null })
      return (
        !!card &&
        JSON.parse(card.options)[0] === 'Run again from Rank jobs' &&
        /stopped at Rank jobs/.test(card.words) &&
        again.state === 'ok' &&
        w.value('Jobs', jobNamed(w, 'Data analyst'), 'Status') === 'Shortlisted'
      )
    },
  },
})

rule('W7', 'a start on a state takes every row that became it, whoever set it, each once', {
  world: [['jobs']],
  // runs a workflow's scripts several times over: slower while every test file runs
  timeout: 30_000,
  cases: {
    'set by a run and by the person, each taken once': async (w) => {
      await source(w, 'Made-up board', 'Data analyst, Office manager')
      await run(w, 'Find jobs')
      await personSets(w, jobNamed(w, 'Office manager'), 'Status', 'Shortlisted')
      const first = await run(w, 'Prepare an application')
      const second = await run(w, 'Prepare an application')
      return (
        first.state === 'ok' &&
        second.state === 'ok' &&
        applications(w, 'Data analyst') === 1 &&
        applications(w, 'Office manager') === 1
      )
    },
    'a row that leaves the state and comes back is taken again': async (w) => {
      const job = await personAdds(w, 'Jobs', { Title: 'Data analyst', Status: 'Shortlisted' })
      await run(w, 'Prepare an application')
      await personSets(w, job, 'Status', 'Applied')
      await personSets(w, job, 'Status', 'Shortlisted')
      await run(w, 'Prepare an application')
      return applications(w, 'Data analyst') === 2
    },
    'a row that became it while paused is picked up once it is on': async (w) => {
      const a = workflow(w, 'Prepare an application')
      const runner = runnerIn(w)
      await personAdds(w, 'Jobs', { Title: 'Data analyst', Status: 'Shortlisted' })
      await runner.runDue()
      const paused = applications(w, 'Data analyst')
      setAutomationState(w.world, a.id, 'on', w.user.id)
      await runner.runDue()
      await runner.runDue()
      return paused === 0 && applications(w, 'Data analyst') === 1
    },
  },
})
