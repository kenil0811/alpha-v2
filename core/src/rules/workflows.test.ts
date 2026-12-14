// A module's workflows (docs/rules.md, W1-W11), on a made-up kit, Job watch: Find jobs reads its
// sources one by one, ranks the jobs they added and shortlists the best; Prepare an application
// starts when a job becomes Shortlisted, whoever shortlisted it.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { checkKit } from '@alpha/kit-sdk'
import type { RunRowsView, WorkflowView } from '../api/workflow-types.ts'
import { automations, setAutomationState } from '../modules/automations.ts'
import { doesBehind } from '../modules/does.ts'
import { keep } from '../modules/keep.ts'
import { install, update } from '../modules/kits/index.ts'
import { caughtIn } from '../modules/runs/caught.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { switchedOff } from '../modules/runs/switches.ts'
import { all, run as exec, one } from '../world/db.ts'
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
        said.some((s) => /runs a script, makes a tab, wakes an agent or asks the person/.test(s)) &&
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
            'steps:\n  - name: Rank\n    does: Ranks.\n    on: Jobs\n    runs: { script: scripts/rank.js }\n    lines: { table: Search rules, headings: [Nice to have] }\n    outcomes:\n      - { name: Nice to have, does: Adds one. }\n',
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

rule('W8', 'each heading a step decides by is one of its outcomes', {
  world: [['jobs']],
  cases: {
    'a heading no outcome names is refused at keep and by the kit check': async (w) => {
      const step = (outcomes: string) =>
        front(
          `steps:\n  - name: Rank\n    does: Ranks.\n    on: Jobs\n    runs: { script: scripts/rank.js }\n    lines: { table: Search rules, headings: [Must have, Counts a lot] }\n${outcomes}`,
        )
      const words = /Each heading a step decides by is one of its outcomes/
      for (const text of [
        step(''),
        step('    outcomes:\n      - { name: Must have, does: Scores nothing. }\n'),
      ]) {
        if (!words.test(await keepRefused(w, 'odd.md', text))) return false
        if (!words.test(kitChecked('odd.md', text))) return false
      }
      const both = step(
        '    outcomes:\n      - { name: Must have, does: Scores nothing. }\n      - { name: counts a lot, does: Adds three. }\n',
      )
      return (await keepRefused(w, 'odd.md', both)) === '' && kitChecked('odd.md', both) === ''
    },
  },
})

rule('W9', 'a step’s does changes whenever its script does', {
  world: [['jobs']],
  cases: {
    'kept again with the same words after its script changed, a workflow is refused; Ready waits on it':
      async (w) => {
        const m = jobsOf(w)
        const by = { actor: { kind: 'alpha' as const }, user: w.user.id }
        const file = 'workflows/find-jobs.md'
        const text = readFileSync(join(m.dir, file), 'utf8')
        const was = 'Scores each new job by the lines under Must have and Counts a lot.'
        if ((await doesBehind(w.world, [m.id])).length) return false
        const script = readFileSync(join(m.dir, 'scripts/rank.js'), 'utf8')
        await keep(w.world, m, 'scripts/rank.js', `${script}\n// a data role scores more\n`, by)
        const behind = (await doesBehind(w.world, [m.id])).join(' ')
        const same = await keepRefused(w, 'find-jobs.md', text)
        // another step's words changing does not stand for Rank jobs' own
        const other = await keepRefused(
          w,
          'find-jobs.md',
          text.replace('Marks the new jobs that scored', 'Marks each new job that scored'),
        )
        const said = await keepRefused(
          w,
          'find-jobs.md',
          text.replace(was, `${was} A data role scores more.`),
        )
        return (
          /Rank jobs's script changed after workflows\/find-jobs.md was kept/.test(behind) &&
          /Rank jobs's script changed since Find jobs was kept: say what Rank jobs does now/.test(
            same,
          ) &&
          /Rank jobs/.test(other) &&
          said === '' &&
          (await doesBehind(w.world, [m.id])).length === 0
        )
      },
  },
})

// A Rank that says which jobs its lines caught: every data job in Jobs, this run's or not, and a
// line that is not one.
const CLAIMS = `export default async (alpha) => {
  const lines = await alpha.rows.list('Search rules')
  const jobs = (alpha.input.handed?.added ?? []).filter((r) => r.table === 'Jobs')
  const data = (await alpha.rows.list('Jobs')).filter((j) => /data/i.test(String(j.values.Title)))
  const caught = { 'not-a-line': jobs.map((j) => j.id) }
  for (const l of lines) caught[l.id] = data.map((j) => j.id)
  await alpha.rows.land('Jobs', jobs.map((j) => ({ key: String(j.values.Title).toLowerCase(), row: j.id, values: { Score: 3 } })))
  return { words: jobs.length + ' ranked.', caught }
}
`

rule(
  'W10',
  "a line's catch is only rows its step touched, and a view's counts are its runs' records",
  {
    world: [['jobs']],
    timeout: 30_000,
    cases: {
      'what a step changes is what its newest run that wrote anything wrote': async (w) => {
        await source(w, 'Made-up board', 'Data analyst, Office manager')
        await run(w, 'Find jobs')
        // nothing new the next time: the steps still say what they change
        await run(w, 'Find jobs')
        const view = (await w.get(`/api/workflows/${workflow(w, 'Find jobs').id}`))
          .body as unknown as WorkflowView
        const of = (step: string) => view.steps.find((s) => s.name === step)?.changes ?? []
        const [sourced] = of('Source jobs')
        const [ranked] = of('Rank jobs')
        const [shortlisted] = of('Shortlist')
        return (
          sourced?.table.name === 'Jobs' &&
          sourced.adds &&
          ranked?.table.name === 'Jobs' &&
          !ranked.adds &&
          ranked.fields.includes('Score') &&
          shortlisted?.fields.join() === 'Status'
        )
      },
      'a line keeps the jobs this run handed Rank, never one already there, and no line that is not one':
        async (w) => {
          const line = await personAdds(w, 'Search rules', {
            Line: 'Title mentions data',
            Need: 'Counts a lot',
            Measures: 'Title',
            Test: 'Mentions',
            Value: 'data',
          })
          const before = await personAdds(w, 'Jobs', { Title: 'Data scientist' })
          await source(w, 'Made-up board', 'Data analyst, Office manager')
          writeFileSync(join(jobsOf(w).dir, 'scripts', 'rank.js'), CLAIMS)
          const out = await run(w, 'Find jobs')
          const rank = one<{ id: string }>(
            w.world.db,
            "SELECT id FROM runs WHERE parent = ? AND step = 'Rank jobs'",
            out.id,
          )
          const caught = rank ? caughtIn(w.world, rank.id) : {}
          return (
            out.state === 'ok' &&
            Object.keys(caught).join() === line &&
            caught[line]?.join() === jobNamed(w, 'Data analyst') &&
            !caught[line]?.includes(before)
          )
        },
      "the workflow's view counts what each step's run did, as its records say, and its counts open those rows":
        async (w) => {
          // a line written as the person writes it on Setup, read as a check
          const { key } = w.world.text.save(
            w.world,
            w.table('Search rules'),
            { under: 'Counts a lot', words: 'Title mentions data' },
            { reading: { field: 'Title', test: 'Mentions', value: 'data' } },
            { actor: { kind: 'person', id: w.user.id }, user: w.user.id },
          )
          await source(w, 'Made-up board', 'Data analyst, Office manager')
          await source(w, 'Quarry Jobs', 'down')
          writeFileSync(join(jobsOf(w).dir, 'scripts', 'rank.js'), CLAIMS)
          const out = await run(w, 'Find jobs')
          const view = (await w.get(`/api/workflows/${workflow(w, 'Find jobs').id}`))
            .body as unknown as WorkflowView
          const [src, rank, short] = view.steps
          const jobs = w.world.records.list(w.table('Jobs').id)
          const shortlisted = jobs.filter((j) => w.value('Jobs', j.id, 'Status') === 'Shortlisted')
          const rows = async (run: string | undefined, q: string) =>
            ((await w.get(`/api/runs/${run}/rows?${q}`)).body as unknown as RunRowsView).ids
          const failed = (await w.get(`/api/runs/${src?.last?.run}/rows?of=failed`))
            .body as unknown as RunRowsView
          return (
            out.state === 'ok' &&
            view.shown?.id === out.id &&
            src?.reads?.on === 2 &&
            JSON.stringify(src.last?.list) ===
              JSON.stringify({ of: 2, done: 1, failed: 1, left: 0 }) &&
            src.last?.wrote.map((t) => `${t.name} ${t.added} ${t.changed}`).join() ===
              `Jobs ${jobs.length} 0` &&
            (await rows(src.last?.run, 'of=added')).length === jobs.length &&
            Object.values(failed.why).join() === 'Quarry Jobs did not answer' &&
            failed.table?.name === 'Sources' &&
            rank?.lines?.count === 1 &&
            rank.last?.caught[key] === 1 &&
            (await rows(rank.last?.run, `of=caught&name=${key}`)).join() ===
              jobNamed(w, 'Data analyst') &&
            rank.last?.wrote[0]?.fields.map((f) => `${f.name} ${f.rows}`).join() === 'Score 2' &&
            short?.last?.outcomes.Shortlist === shortlisted.length &&
            shortlisted.length === 2 &&
            (await rows(short.last?.run, 'of=outcome&name=Shortlist')).sort().join() ===
              shortlisted
                .map((j) => j.id)
                .sort()
                .join() &&
            view.leadsTo.map((l) => `${l.step} ${l.outcome} ${l.workflow.name}`).join() ===
              'Shortlist Shortlist Prepare an application' &&
            // its earlier runs' line says the same, from the same records
            JSON.stringify(view.earlier[0]?.did) ===
              JSON.stringify({ added: jobs.length, failed: 1, marked: { Shortlisted: 2 } })
          )
        },
    },
  },
)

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
    'each source row shows what it gave when last read, a failed one with why, and no column holds it':
      async (w) => {
        const good = await source(w, 'Made-up board', 'Data analyst, Office manager')
        const down = await source(w, 'Quiet board', 'down')
        const before = w
          .table('Sources')
          .fields.map((f) => f.name)
          .join()
        await run(w, 'Find jobs')
        const t = (await w.get(`/api/tables/${w.table('Sources').id}`)).body as {
          switches?: { reads: Record<string, { ok: boolean; words: string }> }
        }
        const reads = t.switches?.reads ?? {}
        return (
          reads[good]?.ok === true &&
          /2 jobs listed/.test(reads[good]?.words ?? '') &&
          reads[down]?.ok === false &&
          /did not answer/.test(reads[down]?.words ?? '') &&
          w
            .table('Sources')
            .fields.map((f) => f.name)
            .join() === before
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
    'it waits on that card, after a restart too, and its view says so in place of a next run':
      async (w) => {
        await source(w, 'Made-up board', 'Data analyst')
        breakRank(w)
        const a = workflow(w, 'Find jobs')
        setAutomationState(w.world, a.id, 'on', w.user.id)
        const day = Date.parse('2026-12-07T09:00:00Z')
        const before = runnerIn(w)
        await before.runDue(day)
        await before.runDue(day + 60_000)
        const runs = () =>
          all(w.world.db, 'SELECT id FROM runs WHERE automation_id = ? AND parent IS NULL', a.id)
            .length
        const opened = runs()
        mendRank(w)
        // a new runner, as after a restart: the day after, it would be due on the clock
        await runnerIn(w).runDue(day + 86_400_000)
        const view = (await w.get(`/api/workflows/${a.id}`)).body as unknown as WorkflowView
        return (
          opened === 2 &&
          runs() === opened &&
          view.waits?.on === 'answer' &&
          !!view.waits.card &&
          view.next === null
        )
      },
    'a run of it that goes to the end, as the person’s Run now, ends the wait': async (w) => {
      await source(w, 'Made-up board', 'Data analyst')
      breakRank(w)
      const a = workflow(w, 'Find jobs')
      setAutomationState(w.world, a.id, 'on', w.user.id)
      const day = Date.parse('2026-12-07T09:00:00Z')
      const before = runnerIn(w)
      await before.runDue(day)
      await before.runDue(day + 60_000)
      const waited = ((await w.get(`/api/workflows/${a.id}`)).body as unknown as WorkflowView).waits
      mendRank(w)
      const now = await run(w, 'Find jobs')
      const card = waited ? w.world.cards.get(waited.card) : undefined
      const view = (await w.get(`/api/workflows/${a.id}`)).body as unknown as WorkflowView
      return (
        waited?.on === 'answer' &&
        now.state === 'ok' &&
        card?.state === 'withdrawn' &&
        view.waits === null &&
        view.next !== null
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
    'run for one row, it takes that one alone, and the others when it next runs': async (w) => {
      const one = await personAdds(w, 'Jobs', { Title: 'Data analyst', Status: 'Shortlisted' })
      await personAdds(w, 'Jobs', { Title: 'Office manager', Status: 'Shortlisted' })
      const a = workflow(w, 'Prepare an application')
      const table = w.world.records.get(one)?.table.name
      await runnerIn(w).runAutomation(a, undefined, { row: { id: one, table } }, { asked: true })
      const alone = applications(w, 'Data analyst') === 1 && applications(w, 'Office manager') === 0
      await run(w, 'Prepare an application')
      return alone && applications(w, 'Office manager') === 1
    },
    'two looks at once take a row once: one held up by another run judges it as it stands after':
      async (w) => {
        w.world.db.exec("UPDATE automations SET state = 'on'")
        const a = workflow(w, 'Prepare an application')
        await personAdds(w, 'Jobs', { Title: 'Data analyst', Status: 'Shortlisted' })
        const runner = runnerIn(w)
        const own = runner.runAutomation.bind(runner)
        let again = 0
        let before = 0
        runner.runAutomation = async (x, ...rest) => {
          if (x.id === a.id) {
            again++
            return own(x, ...rest)
          }
          // the run this look waits on; another look runs the workflow meanwhile
          if (!before++) await own(a, undefined, {})
          return { id: '', state: 'ok', words: '', result: null }
        }
        await runner.runDue(Date.now() + 86_400_000)
        return before > 0 && again === 0 && applications(w, 'Data analyst') === 1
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

// A row's button on Jobs, kept as the person keeps a workflow: it opens an application for the row
// it was pressed on.
const ASK = `export default async (alpha) => {
  const { row } = alpha.input
  await alpha.rows.land('Applications', [{ key: row.id + ':asked', values: { Job: row.id } }])
  return { words: 'Opened one.' }
}
`
const BUTTON = `---
name: Apply now
trigger: { row: Jobs, button: Apply now }
steps:
  - name: Open one
    does: Opens an application for the job it was pressed on.
    runs: { script: scripts/ask.js }
---
Opens an application for one job, when the person asks on its row.
`

rule('W11', 'paused stops a workflow running by itself, never a person’s own press', {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    'a paused workflow’s row button stays, and runs on its row, leaving it paused': async (w) => {
      const ctx = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
      await keep(w.world, jobsOf(w), 'scripts/ask.js', ASK, ctx)
      await keep(w.world, jobsOf(w), 'workflows/apply-now.md', BUTTON, ctx)
      const a = workflow(w, 'Apply now')
      setAutomationState(w.world, a.id, 'paused', w.user.id)
      const job = await personAdds(w, 'Jobs', { Title: 'Data analyst' })
      const table = await w.get(`/api/tables/${w.table('Jobs').id}`)
      const buttons = table.body.buttons as { automation: string; label: string }[]
      const out = await runnerIn(w).runAutomation(
        workflow(w, 'Apply now'),
        { user: w.user.id, turn: null },
        { row: { id: job, table: 'Jobs' } },
        { asked: true },
      )
      return (
        buttons.some((b) => b.automation === a.id && b.label === 'Apply now') &&
        out.state === 'ok' &&
        w.rows('Applications') === 1 &&
        workflow(w, 'Apply now').state === 'paused'
      )
    },
    'paused, its start waits; Run now runs it once and it stays paused': async (w) => {
      const a = workflow(w, 'Prepare an application')
      setAutomationState(w.world, a.id, 'paused', w.user.id)
      await personAdds(w, 'Jobs', { Title: 'Data analyst', Status: 'Shortlisted' })
      await runnerIn(w).runDue()
      const waited = applications(w, 'Data analyst')
      const out = await run(w, 'Prepare an application')
      return (
        waited === 0 &&
        out.state === 'ok' &&
        applications(w, 'Data analyst') === 1 &&
        workflow(w, 'Prepare an application').state === 'paused'
      )
    },
  },
})

rule('W12', 'a workflow’s description says what it does, never when', {
  world: [['jobs']],
  cases: {
    'refused at keep and by the kit check, naming the words': async (w) => {
      const said = (description: string) =>
        front(
          `description: ${description}\nsteps:\n  - name: Rank\n    does: Ranks.\n    runs: { script: scripts/rank.js }\n`,
        )
      const bad = [
        'Every morning, new jobs ranked.',
        'Ranks the new jobs at 07:00.',
        'Ranks the new jobs whenever Jobs change.',
        'Ranks the new jobs on weekdays.',
      ]
      for (const d of bad) {
        const kept = await keepRefused(w, 'odd.md', said(d))
        const checked = kitChecked('odd.md', said(d))
        if (!/description says when it runs/.test(kept) || !/description says when/.test(checked))
          return false
      }
      const fine = await keepRefused(w, 'odd.md', said('Ranks each new job, best first.'))
      return fine === '' && checkKit(KITS.jobs).length === 0
    },
  },
})

rule('W13', 'a module’s workflow kept before workflows runs only once its module is rebuilt', {
  world: [['jobs']],
  cases: {
    'the runner passes it by, and its view has no next run but says why': async (w) => {
      exec(
        w.world.db,
        `INSERT INTO automations (id, module_id, made_by, name, file, state, trigger, last_run_at)
         VALUES ('sch_old', ?, 'kit', 'Old digest', 'automations/old-digest.md', 'on', ?, ?)`,
        jobsOf(w).id,
        JSON.stringify({ every: 'day', at: '08:00' }),
        new Date(Date.now() - 2 * 86_400_000).toISOString(),
      )
      await runnerIn(w).runDue()
      const ran = one(w.world.db, "SELECT 1 FROM runs WHERE automation_id = 'sch_old'")
      const view = (await w.get('/api/workflows/sch_old')).body as unknown as WorkflowView
      const find = (await w.get(`/api/workflows/${workflow(w, 'Find jobs').id}`))
        .body as unknown as WorkflowView
      return !ran && view.before && view.next === null && !find.before
    },
  },
})

rule('W15', 'a list written out as steps, a copy each, is refused: it is rows one step reads', {
  world: [['jobs']],
  cases: {
    'one script on different inputs, or a reader copied with another address': async (w) => {
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id }
      const reader = (url: string) =>
        `// reads ${url}\nexport default async (alpha) => {\n  const page = await alpha.browser.open('${url}')\n  return { words: page.title }\n}\n`
      const keepScript = (name: string, code: string) =>
        keep(w.world, jobsOf(w), `scripts/${name}/run.js`, code, ctx)
      await keepScript('north', reader('https://north.example/jobs'))
      await keepScript('south', reader('https://south.example/jobs?page=2'))
      const wf = (name: string, at: string, steps: string) =>
        `---\nname: ${name}\ntrigger: ${at}\nsteps:\n${steps}touches: [Jobs]\n---\nReads.\n`
      const st = (name: string, script: string, input = '') =>
        `  - name: ${name}\n    does: Reads it.\n    runs: { script: scripts/${script}${input} }\n`
      const daily = "{ every: day, at: '07:00' }"
      // two steps of one workflow, the one script pointed at two boards
      const steps = await keepRefused(
        w,
        'both.md',
        wf(
          'Read both',
          daily,
          st('Read north', 'north/run.js', ", input: { board: 'n' }") +
            st('Read south', 'north/run.js', ", input: { board: 's' }"),
        ),
      )
      // a workflow a board, minutes apart, each with a script of its own that differs only in words
      const first = await keepRefused(
        w,
        'north.md',
        wf('North', daily, st('North', 'north/run.js')),
      )
      const second = await keepRefused(
        w,
        'south.md',
        wf('South', "{ every: day, at: '07:05' }", st('South', 'south/run.js')),
      )
      // two things done with one script, started differently, stand
      const monthly = await keepRefused(
        w,
        'monthly.md',
        wf('Monthly', '{ every: month }', st('Monthly', 'north/run.js', ', input: { months: 1 }')),
      )
      return (
        /one list written out as copies/.test(steps) &&
        first === '' &&
        /North and South|South and North/.test(second) &&
        /a row of a setup table/.test(second) &&
        monthly === ''
      )
    },
  },
})

rule(
  'W14',
  'a kit’s setup row may start switched off, and an update never changes a row’s switch',
  {
    cases: {
      'shipped off it starts off; the person’s switch stands through an update; a new one starts off':
        async (w) => {
          const dir = mkdtempSync(join(tmpdir(), 'alpha-w14-'))
          try {
            const kit = join(dir, 'jobs')
            cpSync(KITS.jobs, kit, { recursive: true })
            const rows = (more: string) =>
              `Sources:\n  - { key: northgate, values: { Name: Northgate board, Kind: Board, Lists: Data analyst } }\n  - { key: quarry, values: { Name: Quarry board, Kind: Board, Lists: down }, off: true }\n${more}`
            writeFileSync(join(kit, 'setup.yaml'), rows(''))
            if (checkKit(kit).length) return false
            const person = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
            await install(w.world, kit, person)
            const sources = w.table('Sources')
            const named = (name: string) =>
              w.world.records
                .list(sources.id)
                .find((r) => w.value('Sources', r.id, 'Name') === name)?.id ?? ''
            const startedOff = switchedOff(w.world, sources.id)
            if (startedOff.length !== 1 || startedOff[0] !== named('Quarry board')) return false
            // the person switches it on, then the kit's next version ships it off again and adds one
            const on = await w.post(`/api/rows/${named('Quarry board')}/switch`, { on: true })
            const manifest = join(kit, 'module.yaml')
            writeFileSync(
              manifest,
              readFileSync(manifest, 'utf8').replace('version: 0.1.0', 'version: 0.1.1'),
            )
            writeFileSync(
              join(kit, 'setup.yaml'),
              rows(
                '  - { key: kestrel, values: { Name: Kestrel board, Kind: Board, Lists: Data engineer }, off: true }\n',
              ),
            )
            await update(w.world, 'Job watch', kit, person)
            const after = switchedOff(w.world, sources.id)
            return on.status === 200 && after.length === 1 && after[0] === named('Kestrel board')
          } finally {
            rmSync(dir, { recursive: true, force: true })
          }
        },
      'refused by pnpm kit check where no workflow reads its table row by row': () => {
        const dir = mkdtempSync(join(tmpdir(), 'alpha-w14-'))
        try {
          const kit = join(dir, 'jobs')
          cpSync(KITS.jobs, kit, { recursive: true })
          rmSync(join(kit, 'workflows', 'find-jobs.md'))
          writeFileSync(
            join(kit, 'setup.yaml'),
            'Sources:\n  - { key: quarry, values: { Name: Quarry board, Kind: Board }, off: true }\n',
          )
          return Promise.resolve(
            checkKit(kit).some((p) =>
              /quarry in Sources starts off, but no workflow reads/.test(p),
            ),
          )
        } finally {
          rmSync(dir, { recursive: true, force: true })
        }
      },
    },
  },
)

// A Shortlist that marks every data job Shortlisted and tries the others back to New, and one that
// is no outcome of it (Not a fit) on a job the person set.
const FORWARD = `export default async (alpha) => {
  const jobs = await alpha.rows.list('Jobs')
  await alpha.rows.land('Jobs', jobs.map((j) => ({
    key: String(j.values.Title).toLowerCase(),
    row: j.id,
    values: { Status: /data/i.test(String(j.values.Title)) ? 'Shortlisted' : /office/i.test(String(j.values.Title)) ? 'Not a fit' : 'New' },
  })))
  return { words: jobs.length + ' looked at.' }
}
`

rule('W16', "a step's outcome moves the person's own state on, only forward", {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    'set forward over theirs, never back, and nothing its outcomes do not name': async (w) => {
      const ahead = await personAdds(w, 'Jobs', { Title: 'Data scientist' })
      const applied = await personAdds(w, 'Jobs', { Title: 'Data analyst' })
      const office = await personAdds(w, 'Jobs', { Title: 'Office manager' })
      await personSets(w, ahead, 'Status', 'New')
      await personSets(w, applied, 'Status', 'Applied')
      await personSets(w, office, 'Status', 'New')
      writeFileSync(join(jobsOf(w).dir, 'scripts', 'shortlist.js'), FORWARD)
      await runnerIn(w).runAutomation(
        workflow(w, 'Find jobs'),
        { user: w.user.id, turn: null },
        {},
        { asked: true, only: 'Shortlist' },
      )
      return (
        w.value('Jobs', ahead, 'Status') === 'Shortlisted' &&
        w.value('Jobs', applied, 'Status') === 'Applied' &&
        w.value('Jobs', office, 'Status') === 'New'
      )
    },
  },
})
