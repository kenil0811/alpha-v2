// A build on New module (docs/rules.md, D16-D19): nothing of the module is made before the person
// answers its brief Build it; a new module is then written in its draft, and nothing of it is in
// the firm's world until their Turn it on puts it in; Ready lists every check of that brief; a
// change to a module that is there goes through the doors, its workflows paused until Turn it on.
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { parse, stringify } from 'yaml'
import { fileWall } from '../engine/filewall.ts'
import { buildTools } from '../engine/tools/build.ts'
import type { Tooling } from '../engine/tools/common.ts'
import { deskTools } from '../engine/tools/desk.ts'
import { moduleTools } from '../engine/tools/module.ts'
import { rowTools } from '../engine/tools/rows.ts'
import { runTools } from '../engine/tools/run.ts'
import { shapeTools } from '../engine/tools/shape.ts'
import { automations } from '../modules/automations.ts'
import { afterBuildAnswer } from '../modules/build-brief.ts'
import { draftDir, noteDraftTried } from '../modules/build-draft.ts'
import { BUILD_TITLE, READY } from '../modules/builds.ts'
import { installedKits } from '../modules/kits/index.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { putIn } from '../modules/turn-on.ts'
import type { Card } from '../world/cards.ts'
import { one } from '../world/db.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const BRIEF = {
  name: 'Van stock',
  job: 'Know what is on each van.',
  found: { line: 'Plumbing firms count van stock weekly against a list per van.' },
  know: [{ what: 'Who uses it', answer: 'The owner and three drivers', from: 'you' }],
  checks: ['Each van shows what it carries', 'A part below its minimum is flagged'],
  steps: ['A list of vans and the parts on each', 'A flag on a part below its minimum'],
  workflows: [
    {
      name: 'Count the suppliers',
      starts: 'every morning at 7',
      steps: [{ name: 'Count the suppliers', does: 'Counts them.' }],
    },
  ],
}

// the one script and the workflow of two steps a build keeps, one handing on to the next
const GREET = `export default async () => ({ words: 'Greeted.' })
`
const TWO = `---
name: Count and greet
trigger: { every: day, at: '07:00' }
steps:
  - name: Count
    does: Counts the suppliers.
    runs: { script: scripts/suppliers/run.js }
  - name: Greet
    does: Greets them.
    runs: { script: scripts/greet/run.js }
touches: []
effects: []
---
Counts the suppliers, then greets them.
`

const COUNT = `export default async (alpha) => {
  const r = await alpha.rows.list('Suppliers')
  return { words: r.length + ' suppliers' }
}
`
const DAILY = `---
name: Count the suppliers
trigger: { every: day, at: '07:00' }
steps:
  - name: Count the suppliers
    does: Counts the suppliers each morning.
    runs: { script: scripts/suppliers/run.js }
touches: []
effects: []
---
Counts the suppliers each morning.
`

// A new module as its build writes it in its draft: one table, and a workflow of one step or two.
const KIT = `name: Van stock
version: 0.1.0
api: 7
business_case: { for: The owner, keeps: What is on each van, decides: What to restock }
tables:
  - name: Vans
    about: A van and what it carries.
    fields:
      - { name: Name, kind: text, about: The van. }
      - { name: Driver, kind: text, about: Who drives it. }
`
const VANS = `export default async (alpha) => {
  const r = await alpha.rows.list('Vans')
  return { words: r.length + ' vans' }
}
`
const COUNT_VANS = `---
name: Count the vans
trigger: { every: day, at: '07:00' }
steps:
  - name: Count the vans
    does: Counts the vans each morning.
    runs: { script: scripts/vans/run.js }
touches: []
effects: []
---
Counts the vans each morning.
`
const COUNT_AND_GREET = TWO.replace('scripts/suppliers/run.js', 'scripts/vans/run.js')
  .replace('Counts the suppliers.', 'Counts the vans.')
  .replace('Counts the suppliers, then greets them.', 'Counts the vans, then greets them.')

// where the core's own browser is kept, to draw a draft's page
const BROWSERS = join(import.meta.dirname, '..', '..', '..', '.data', 'browsers')
const FLEET = `<title>Fleet</title><script>
alpha.page(async () => [
  { heading: 'The fleet', level: 1 },
  { text: 'Every van and what it carries.' },
])
</script>`

// A draft's module.yaml as a test changes it: a field added to one of its tables.
interface DraftYaml {
  tables: { name: string; fields: { name: string; kind: string; about?: string }[] }[]
}
function fieldOf(
  m: DraftYaml,
  table: string,
  field: DraftYaml['tables'][number]['fields'][number],
) {
  m.tables.find((t) => t.name === table)?.fields.push(field)
}

// A build New module started, its thread's turn, and the tools as its builder holds them there. A
// change to a module that is there (Change this module) sits on that module.
function aBuild(w: RuleWorld, change?: string) {
  const task = w.world.tasks.add(
    {
      title: `${BUILD_TITLE}${change ? `Change ${change}: ` : ''}Van stock`,
      owner: { kind: 'alpha', id: null },
      ...(change ? { on: { module: w.world.shape.module(change)?.id ?? '' } } : {}),
    },
    { actor: { kind: 'person', id: w.user.id }, user: w.user.id },
  )
  const turn = `task:${task.id}:1`
  w.here.current = { ...w.here.current, turn }
  const engine = {} as unknown as BrowserEngine
  const tooling = {
    world: w.world,
    here: w.here,
    hands: {
      runner: new AutomationRunner(w.world, () => engine),
      browser: () => engine,
      browsers: BROWSERS,
    },
    ctx: () => ({ actor: { kind: 'alpha' as const }, user: w.user.id, turn, said: null }),
  } as unknown as Tooling
  const tools = [
    ...shapeTools(tooling),
    ...rowTools(tooling),
    ...buildTools(tooling),
    ...deskTools(tooling),
    ...runTools(tooling),
    ...moduleTools(tooling),
  ]
  // the build's draft, and a file written in it as the builder's file tools write one
  const draft = draftDir(w.world, task.id)
  const write = (rel: string, text: string) => {
    mkdirSync(dirname(join(draft, rel)), { recursive: true })
    writeFileSync(join(draft, rel), text)
  }
  // the draft's module.yaml changed as the builder would edit it
  const edit = (how: (m: DraftYaml) => void) => {
    const m = parse(readFileSync(join(draft, 'module.yaml'), 'utf8')) as DraftYaml
    how(m)
    writeFileSync(join(draft, 'module.yaml'), stringify(m))
  }
  const call = async (name: string, input: Record<string, unknown>) => {
    const t = tools.find((x) => x.name === name)
    if (!t) throw new Error(`No ${name} tool.`)
    const r = await t.handler(input)
    return {
      refused: !!r.isError,
      text: r.content.map((c) => ('text' in c ? c.text : '')).join(''),
    }
  }
  const cards = () =>
    w.world.cards.waiting(w.user.id).filter((c) => c.turn?.startsWith(`task:${task.id}:`))
  // a question about the work, put as the builder's ask tool puts it, and the person's answer
  const question = (words: string) =>
    w.world.cards.open({
      kind: 'question',
      words,
      options: ['By phone', 'By email'],
      actor: { kind: 'alpha' },
      user: w.user.id,
      turn,
    })
  const asked = (words = 'How do you count a van’s stock today?') => {
    const c = question(words)
    w.world.cards.answer(c.id, 'By phone', { kind: 'person', id: w.user.id })
    looked()
  }
  // a web search the builder made in the build, as its step's line says it
  const looked = () =>
    w.world.line({
      actor: { kind: 'alpha' },
      kind: 'call',
      words: 'Searched the web for “how plumbers count van stock”',
      data: { tool: 'WebSearch' },
      user: w.user.id,
      turn,
    })
  // the person answers a card in the window, and the builder hears what came of it
  const answer = (card: Card | undefined, choice: string) => {
    if (!card) throw new Error('No card to answer.')
    const done = w.world.cards.answer(card.id, choice, { kind: 'person', id: w.user.id })
    return afterBuildAnswer(w.world, done, w.user.id)
  }
  // the brief answered Build it, after a question and something looked up
  const begun = async (brief: object = BRIEF) => {
    asked()
    await call('build', { action: 'brief', brief })
    return answer(cards()[0], 'Build it') ?? ''
  }
  // Ready as the builder puts it: each check with the test that proves it, or why none can
  const ready = (
    checks?: { check: string; test?: string; cannot?: string }[],
    not_done?: string,
    real: { source: string; compared?: string; cannot?: string }[] = [
      { source: 'example.com', cannot: 'A made-up site.' },
    ],
  ) =>
    call('build', {
      action: 'ready',
      ready: {
        built: ['A list of vans'],
        checks:
          checks ??
          BRIEF.checks.map((check) => ({ check, cannot: 'Only their own vans show it.' })),
        ...(not_done ? { not_done } : {}),
        real,
      },
    })
  return {
    task: task.id,
    turn,
    call,
    cards,
    answer,
    question,
    asked,
    looked,
    draft,
    write,
    edit,
    begun,
    ready,
  }
}

const TABLE = {
  action: 'make_table',
  module: 'Van stock',
  table: 'Vans',
  about: 'A van and what it carries.',
  business_case: { for: 'The owner', keeps: 'What is on each van', decides: 'What to restock' },
  fields: [
    { name: 'Name', kind: 'text', about: 'The van.' },
    { name: 'Driver', kind: 'text', about: 'Who drives it.' },
  ],
}

rule('D16', 'in a build, nothing of the module is made before its brief is answered Build it', {
  // tries in worlds of their own: seconds each when the whole check runs beside
  timeout: 30_000,
  world: [['managed']],
  cases: {
    'a table and a row wait for Build it; a new module is then written in its draft': async (w) => {
      const b = aBuild(w)
      const early = await b.call('shape', TABLE)
      const row = await b.call('write', {
        table: 'Suppliers',
        rows: [
          { values: { Name: 'Van Parts Co' }, provenance: { kind: 'assumed', basis: 'a test' } },
        ],
      })
      const before = !w.world.shape.table('Vans')
      // the brief never sits beside a question still waiting
      const first = b.question('How do you count a van’s stock today?')
      const beside = await b.call('build', { action: 'brief', brief: BRIEF })
      w.world.cards.answer(first.id, 'By phone', { kind: 'person', id: w.user.id })
      await b.call('build', { action: 'brief', brief: BRIEF })
      const steps = b.answer(b.cards()[0], 'Build it') ?? ''
      // from Build it the module is written in its draft: the doors on the firm's world stay shut
      const later = await b.call('shape', TABLE)
      const kept = await b.call('keep', {
        module: 'Van stock',
        path: 'scripts/vans/run.js',
        content: VANS,
      })
      b.write('module.yaml', KIT)
      const checked = await b.call('build', { action: 'check' })
      // the file tools write its own draft, its module.yaml too, and no module's folder meanwhile
      const roots = {
        modules: realpathSync(w.world.paths.modules),
        drafts: realpathSync(w.world.paths.drafts),
      }
      const own = join(roots.drafts, b.task)
      const wall = (file_path: string, mine: string | null) =>
        fileWall('Write', { file_path }, '/desk', roots.modules, [], {
          root: roots.drafts,
          own: mine,
        }).allow
      const files =
        wall(join(own, 'module.yaml'), own) &&
        !wall(join(own, 'module.yaml'), null) &&
        !wall(join(roots.modules, 'bakery', 'scripts', 'a.js'), own) &&
        wall(join(roots.modules, 'bakery', 'scripts', 'a.js'), null)
      return (
        files &&
        beside.refused &&
        /waits for the person/.test(beside.text) &&
        early.refused &&
        /Nothing is built before the brief/.test(early.text) &&
        row.refused &&
        before &&
        later.refused &&
        /belongs in the draft/.test(later.text) &&
        kept.refused &&
        existsSync(join(b.draft, 'module.yaml')) &&
        new RegExp(b.draft).test(steps) &&
        /"problems":\s*"none"/.test(checked.text) &&
        !w.world.shape.module('Van stock') &&
        !w.world.shape.table('Vans') &&
        // the brief's steps became the build's, for Alpha, each named to the builder by its id
        w.world.tasks.list({ parent: b.task }).length === 2 &&
        /A flag on a part below its minimum/.test(steps)
      )
    },
    'the brief draws what it does by itself, or says nothing does': async (w) => {
      const b = aBuild(w)
      b.asked()
      const { workflows, ...undrawn } = BRIEF
      const without = await b.call('build', { action: 'brief', brief: undrawn })
      const drawn = await b.call('build', { action: 'brief', brief: BRIEF })
      const card = b.cards()[0]
      const shown = /By itself[\s\S]*Count the suppliers.*every morning at 7[\s\S]*1\. Count/.test(
        card?.detail ?? '',
      )
      const nothing = await b.call('build', {
        action: 'brief',
        brief: { ...BRIEF, workflows: [] },
      })
      return (
        workflows.length === 1 &&
        without.refused &&
        /Draw what it does by itself/.test(without.text) &&
        !drawn.refused &&
        shown &&
        !nothing.refused
      )
    },
    'Skip the questions has it built on its best guess, with no brief card': async (w) => {
      const b = aBuild(w)
      const q = b.question('How do you count a van’s stock today?')
      const told = b.answer(q, 'Skip the questions') ?? ''
      const kept = await b.call('build', {
        action: 'brief',
        brief: {
          ...BRIEF,
          know: [{ what: 'Who uses it', answer: 'The owner alone', from: 'assumed' }],
        },
      })
      const noCard = !b.cards().length
      b.write('module.yaml', KIT)
      const put = await b.ready()
      const card = b.cards().find((c) => c.call?.tool === READY)
      const view = await w.get(`/api/builds/${b.task}`)
      return (
        /skipped the questions/.test(told) &&
        !kept.refused &&
        /kept without a card/.test(kept.text) &&
        noCard &&
        existsSync(join(b.draft, 'module.yaml')) &&
        w.world.tasks.list({ parent: b.task }).length === 2 &&
        !put.refused &&
        /Assumed, since you skipped the questions[\s\S]*Who uses it: The owner alone/.test(
          card?.detail ?? '',
        ) &&
        (view.body.ready as { assumed: string[] }).assumed.length === 1
      )
    },
    'a change is made on a copy of the module, which is as it was until Turn it on': async (w) => {
      const b = aBuild(w, 'Bakery')
      const said = await b.begun()
      const bakery = w.table('Suppliers').module
      const before = automations(w.world, bakery.id).length
      // the copy holds its files and its tables as they are now, never its rows
      const copied =
        existsSync(join(b.draft, 'workflows', 'counter.md')) &&
        !existsSync(join(b.draft, 'setup.yaml')) &&
        /name: Bakery[\s\S]*Suppliers/.test(readFileSync(join(b.draft, 'module.yaml'), 'utf8'))
      const door = await b.call('shape', {
        action: 'add_fields',
        table: 'Suppliers',
        fields: [{ name: 'Phone', kind: 'text', about: 'Their number.' }],
      })
      const live = await b.call('module', { action: 'check', module: 'Bakery' })
      b.edit((m) =>
        fieldOf(m, 'Suppliers', { name: 'Phone', kind: 'text', about: 'Their number.' }),
      )
      b.write('scripts/suppliers/run.js', COUNT)
      b.write('workflows/count-the-suppliers.md', DAILY)
      const checked = await b.call('build', { action: 'check' })
      return (
        /a copy of Bakery as it is now/.test(said) &&
        copied &&
        door.refused &&
        /belongs in the draft/.test(door.text) &&
        live.refused &&
        /"problems":\s*"none"/.test(checked.text) &&
        /Count the suppliers/.test(checked.text) &&
        !/Counter/.test(checked.text) &&
        !w.table('Suppliers').fields.some((f) => f.name === 'Phone') &&
        automations(w.world, bakery.id).length === before
      )
    },
    'a managed module takes no change from a build': async (w) => {
      const b = aBuild(w, 'Case desk')
      b.asked()
      const brief = await b.call('build', { action: 'brief', brief: BRIEF })
      return brief.refused && /managed by/.test(brief.text) && !existsSync(b.draft)
    },
    'a build Set up Alpha started was agreed there: its brief is kept without a card': async (
      w,
    ) => {
      const task = w.world.tasks.add(
        {
          title: `${BUILD_TITLE}Build Van stock for Restocking`,
          notes: 'I said yes to its playback in Set up Alpha: "We’d build Van stock".',
          owner: { kind: 'alpha', id: null },
        },
        { actor: { kind: 'person', id: w.user.id }, user: w.user.id },
      )
      const turn = `task:${task.id}:1`
      const tooling = {
        world: w.world,
        here: w.here,
        ctx: () => ({ actor: { kind: 'alpha' as const }, user: w.user.id, turn, said: null }),
      } as unknown as Tooling
      const [shape] = shapeTools(tooling)
      const [build] = buildTools(tooling)
      const kept = await build?.handler({ action: 'brief', brief: BRIEF })
      const made = await shape?.handler(TABLE)
      return (
        !kept?.isError &&
        // it too is built in its draft, begun the moment its brief is kept
        !!made?.isError &&
        existsSync(join(draftDir(w.world, task.id), 'module.yaml')) &&
        w.world.cards.waiting(w.user.id).length === 0 &&
        w.world.tasks.list({ parent: task.id }).length === 2
      )
    },
  },
})

rule('D17', 'a build’s Ready card lists every check of the brief the person answered', {
  // tries in worlds of their own and a page drawn: seconds each when the whole check runs beside
  timeout: 30_000,
  cases: {
    'Ready is refused before the brief, and while it leaves a check out': async (w) => {
      const b = aBuild(w)
      const first = await b.ready([])
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      const shows = { check: 'Each van shows what it carries', test: 'each-van-shows' }
      const flagged = 'A part below its minimum is flagged'
      b.write(
        'tests/each-van-shows.yaml',
        "script: scripts/vans/run.js\nrows: { Vans: [{ Name: Van 1 }] }\nexpect: { state: ok, words: '1 vans' }\n",
      )
      const one = await b.ready([shows])
      const unsaid = await b.ready([shows, { check: flagged }])
      const unknown = await b.ready([shows, { check: flagged, test: 'no-such-test' }])
      const both = await b.ready([
        shows,
        { check: flagged, cannot: 'No part is below its minimum yet.' },
      ])
      const card = b.cards().find((c) => c.call?.tool === READY)
      const view = await w.get(`/api/builds/${b.task}`)
      const ready = view.body.ready as {
        checks: { result: string; how: string }[]
        holds: { label: string; line: string }[]
      }
      return (
        first.refused &&
        /comes after the brief/.test(first.text) &&
        one.refused &&
        /A part below its minimum is flagged/.test(one.text) &&
        unsaid.refused &&
        /Neither is given/.test(unsaid.text) &&
        unknown.refused &&
        /keeps no test called no-such-test/.test(unknown.text) &&
        !both.refused &&
        !!card &&
        card.options[0] === 'Turn it on' &&
        // the result is the test's own, never the builder's word for it
        ready.checks[0]?.result === 'passed' &&
        /Its test passes: each van shows/.test(ready.checks[0]?.how ?? '') &&
        ready.checks[1]?.result === 'cannot prove' &&
        /no test can show it/.test(card.detail ?? '') &&
        ready.holds[0]?.label === 'What is in it' &&
        /Vans\. No pages\./.test(ready.holds[0]?.line ?? '') &&
        /Puts Van stock in your Alpha/.test(card.detail ?? '')
      )
    },
    'a failing test is said first and does not block, once what could not be fixed is said': async (
      w,
    ) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      const yaml = (words: string) =>
        `script: scripts/vans/run.js\nrows: { Vans: [{ Name: Van 1 }] }\nexpect: { state: ok, words: '${words}' }\n`
      b.write('tests/each-van-shows.yaml', yaml('1 vans'))
      b.write('tests/a-part-is-flagged.yaml', yaml('1 flagged'))
      b.write('tests/an-extra.yaml', yaml('2 vans'))
      const checks = [
        { check: 'Each van shows what it carries', test: 'each-van-shows' },
        { check: 'A part below its minimum is flagged', test: 'a-part-is-flagged' },
      ]
      const silent = await b.ready(checks)
      const said = await b.ready(checks, 'Flagging needs the parts list, which is not built yet.')
      const card = b.cards().find((c) => c.call?.tool === READY)
      const view = await w.get(`/api/builds/${b.task}`)
      const ready = view.body.ready as {
        checks: { result: string }[]
        failing: { name: string }[]
      }
      return (
        silent.refused &&
        /fix it and check again/.test(silent.text) &&
        !said.refused &&
        /^\*\*2 tests fail\*\*/.test(card?.detail ?? '') &&
        ready.checks.map((c) => c.result).join() === 'passed,failed' &&
        ready.failing.map((f) => f.name).join() === 'an-extra' &&
        card?.options[0] === 'Turn it on'
      )
    },
    'a page of the draft is drawn before Turn it on, and its picture is on Ready': async (w) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('pages/fleet.html', FLEET)
      const none = await b.call('look', { module: 'Van stock', page: 'depot' })
      const seen = await b.call('look', {
        module: 'Van stock',
        page: 'fleet',
        rows: { Vans: [{ Name: 'Van 1' }] },
      })
      await b.ready()
      const view = await w.get(`/api/builds/${b.task}`)
      const ready = view.body.ready as {
        pictures: { page: string; title: string; picture: string }[]
        holds: { line: string }[]
      }
      return (
        none.refused &&
        /no page called depot/.test(none.text) &&
        !seen.refused &&
        /The draft's page fleet/.test(seen.text) &&
        ready.pictures.length === 1 &&
        ready.pictures[0]?.page === 'fleet' &&
        // a page is named by its title wherever Ready names it, never by its file
        ready.pictures[0]?.title === 'Fleet' &&
        existsSync(w.world.files.path(ready.pictures[0]?.picture ?? '')) &&
        /Pages: Fleet\./.test(ready.holds[0]?.line ?? '') &&
        !w.world.shape.module('Van stock')
      )
    },
    'a draft the check faults gets no Ready': async (w) => {
      const b = aBuild(w)
      await b.begun()
      // a table of a name another module here already has cannot go in
      b.write('module.yaml', KIT.replace('name: Vans', 'name: Suppliers'))
      const clash = await b.ready()
      const checked = await b.call('build', { action: 'check' })
      // what only putting it in shows (a list named as the table's own) is found before Ready too
      b.write('module.yaml', `${KIT}    views:\n      - { name: All, layout: table }\n`)
      const named = await b.ready()
      const said = await b.call('build', { action: 'check' })
      b.write('module.yaml', KIT)
      const fine = await b.ready()
      return (
        clash.refused &&
        /already a table called Suppliers/.test(clash.text) &&
        /already a table called Suppliers/.test(checked.text) &&
        named.refused &&
        /taken by the table itself/.test(named.text) &&
        /taken by the table itself/.test(said.text) &&
        !fine.refused
      )
    },
    'Ready is refused while a workflow of the draft has no passing try': async (w) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      b.write('workflows/count-the-vans.md', COUNT_VANS)
      const untried = await b.ready()
      // the try itself, from the draft, in a world of its own: nothing of it in the firm's world
      const tried = await b.call('run', { module: 'Van stock', workflow: 'Count the vans' })
      const ok = await b.ready()
      // a try starts with the rows the draft ships, but in a table it gives rows of its own for
      b.write('setup.yaml', 'Vans:\n  - key: van-1\n    values: { Name: Van 1, Driver: Sam }\n')
      const shipped = await b.call('run', { module: 'Van stock', workflow: 'Count the vans' })
      const given = await b.call('run', {
        module: 'Van stock',
        workflow: 'Count the vans',
        rows: { Vans: [{ Name: 'A' }, { Name: 'B' }] },
      })
      // its code changed since is a workflow to try again
      b.write('scripts/vans/run.js', `${VANS}// again\n`)
      const stale = await b.ready()
      return (
        untried.refused &&
        /Try Count the vans from start to end first/.test(untried.text) &&
        !tried.refused &&
        /"state":\s*"ok"/.test(tried.text) &&
        /0 vans/.test(tried.text) &&
        /1 vans/.test(shipped.text) &&
        /2 vans/.test(given.text) &&
        !w.world.shape.module('Van stock') &&
        !ok.refused &&
        stale.refused
      )
    },
    'Ready is refused while a workflow of several steps has no try from start to end': async (
      w,
    ) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      b.write('scripts/greet/run.js', GREET)
      b.write('workflows/count-and-greet.md', COUNT_AND_GREET)
      // each step tried on its own is not the workflow tried
      await b.call('run', { module: 'Van stock', workflow: 'Count and greet', step: 'Count' })
      await b.call('run', { module: 'Van stock', workflow: 'Count and greet', step: 'Greet' })
      const apart = await b.ready()
      await b.call('run', { module: 'Van stock', workflow: 'Count and greet' })
      const whole = await b.ready()
      const card = b.cards().find((c) => c.call?.tool === READY)
      const view = await w.get(`/api/builds/${b.task}`)
      const flows = (view.body.ready as { workflows: { steps: unknown[]; tried: boolean }[] })
        .workflows
      return (
        apart.refused &&
        /Try Count and greet from start to end first/.test(apart.text) &&
        !whole.refused &&
        /Count and greet\*\*, every day at 07:00: Count → Greet/.test(card?.detail ?? '') &&
        flows.length === 1 &&
        flows[0]?.steps.length === 2 &&
        flows[0].tried
      )
    },
    'Ready says how each site it reads was checked on real data, and only what this build read counts as compared':
      async (w) => {
        const b = aBuild(w, 'Bakery')
        await b.begun()
        b.edit((m) =>
          fieldOf(m, 'Suppliers', { name: 'Phone', kind: 'text', about: 'Their number.' }),
        )
        const unsaid = await b.ready(undefined, undefined, [])
        const unread = await b.ready(undefined, undefined, [
          { source: 'example.com', compared: '3 suppliers, each with its page' },
        ])
        w.world.line({
          actor: { kind: 'alpha', id: 'builder' },
          kind: 'call',
          words: 'Opened a supplier page',
          data: { tool: 'WebFetch', input: { url: 'https://example.com/suppliers/1' } },
          user: w.user.id,
          turn: b.turn,
        })
        const read = await b.ready(undefined, undefined, [
          { source: 'example.com', compared: '3 suppliers, each with its page' },
        ])
        const compared = b.cards().find((c) => c.call?.tool === READY)?.detail ?? ''
        const cannot = await b.ready()
        const not = b.cards().find((c) => c.call?.tool === READY && c.state === 'waiting')
        return (
          unsaid.refused &&
          /example\.com is not said/.test(unsaid.text) &&
          unread.refused &&
          /This build read nothing from example\.com/.test(unread.text) &&
          !read.refused &&
          /Checked on real data[\s\S]*✓ example\.com: 3 suppliers, each with its page/.test(
            compared,
          ) &&
          !cannot.refused &&
          /– example\.com: not checked on real data: A made-up site\./.test(not?.detail ?? '')
        )
      },
    'a change’s Ready says what it changes; a workflow it left alone needs no new try': async (
      w,
    ) => {
      const b = aBuild(w, 'Bakery')
      await b.begun()
      const none = await b.ready()
      b.edit((m) =>
        fieldOf(m, 'Suppliers', { name: 'Phone', kind: 'text', about: 'Their number.' }),
      )
      b.write('scripts/suppliers/run.js', COUNT)
      b.write('workflows/count-the-suppliers.md', DAILY)
      const untried = await b.ready()
      await b.call('run', {
        module: 'Bakery',
        workflow: 'Count the suppliers',
        rows: { Suppliers: [{ Name: 'Mill Lane Flour' }] },
      })
      const ok = await b.ready()
      const card = b.cards().find((c) => c.call?.tool === READY)
      const view = await w.get(`/api/builds/${b.task}`)
      const ready = view.body.ready as { changes: string[]; workflows: { name: string }[] }
      return (
        none.refused &&
        /changes nothing yet/.test(none.text) &&
        untried.refused &&
        /Try Count the suppliers from start to end first/.test(untried.text) &&
        !/Counter/.test(untried.text) &&
        !ok.refused &&
        /What changes[\s\S]*A new workflow, Count the suppliers[\s\S]*Suppliers gains Phone/.test(
          card?.detail ?? '',
        ) &&
        /Brings the change into Bakery/.test(card?.detail ?? '') &&
        ready.changes.length === 2 &&
        ready.workflows.map((x) => x.name).join() === 'Count the suppliers' &&
        view.body.draft === true
      )
    },
  },
})

rule('D18', 'nothing a build made runs until the person turns the build on', {
  // tries in worlds of their own and a page drawn: seconds each when the whole check runs beside
  timeout: 30_000,
  world: [['maintained']],
  cases: {
    'a new module is in the firm’s world only from Turn it on, which puts its draft in': async (
      w,
    ) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      b.write('workflows/count-the-vans.md', COUNT_VANS)
      b.write('setup.yaml', 'Vans:\n  - key: van-1\n    values: { Name: Van 1, Driver: Sam }\n')
      noteDraftTried(w.world, b.task, b.draft, {
        scripts: ['scripts/vans/run.js'],
        workflow: 'Count the vans',
        whole: true,
      })
      await b.ready()
      const ready = b.cards().find((c) => c.call?.tool === READY)
      const before = !w.world.shape.module('Van stock') && automations(w.world).length
      const switches = /Switches on Count the vans/.test(ready?.detail ?? '')
      const done = w.world.cards.answer(ready?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      const during = (await w.get(`/api/builds/${b.task}`)).body.stage
      const said = await putIn(w.world, done, w.user.id)
      const m = w.world.shape.module('Van stock')
      const a = m ? automations(w.world, m.id).find((x) => x.name === 'Count the vans') : undefined
      const view = await w.get(`/api/builds/${b.task}`)
      // made here now, no kit's; and the build changes it only on a copy from here on
      const after = await b.call('shape', {
        action: 'add_fields',
        table: 'Vans',
        fields: [{ name: 'Plate', kind: 'text', about: 'Its number plate.' }],
      })
      return (
        before === automations(w.world).length - 1 &&
        switches &&
        during === 'ready' &&
        /Van stock is in their Alpha now/.test(said) &&
        /Turned on Count the vans/.test(said) &&
        !!m &&
        a?.state === 'on' &&
        w.world.records.list(w.table('Vans').id).length === 1 &&
        !installedKits(w.world).some((k) => k.module === m.id) &&
        !existsSync(b.draft) &&
        view.body.stage === 'on' &&
        (view.body.made as { name: string }[]).map((x) => x.name).join() === 'Van stock' &&
        after.refused &&
        /mend/.test(after.text)
      )
    },
    'once it is on, a fix is made on a copy, and only its Turn it on brings it in': async (w) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      b.write('workflows/count-the-vans.md', COUNT_VANS)
      noteDraftTried(w.world, b.task, b.draft, {
        scripts: ['scripts/vans/run.js'],
        workflow: 'Count the vans',
        whole: true,
      })
      await b.ready()
      const first = b.cards().find((c) => c.call?.tool === READY)
      const on = w.world.cards.answer(first?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      await putIn(w.world, on, w.user.id)
      // their own rows still come in; the module's shape does not change through the doors
      const rows = await b.call('write', {
        table: 'Vans',
        rows: [{ values: { Name: 'Van 2' }, provenance: { kind: 'assumed', basis: 'a test' } }],
      })
      const shut = await b.call('shape', {
        action: 'add_fields',
        table: 'Vans',
        fields: [{ name: 'Plate', kind: 'text', about: 'Its number plate.' }],
      })
      const vague = await b.call('build', { action: 'mend', wrong: ' ' })
      const begun = await b.call('build', { action: 'mend', wrong: 'Vans need their plate' })
      const copied = existsSync(join(b.draft, 'workflows', 'count-the-vans.md'))
      const mid = (await w.get(`/api/builds/${b.task}`)).body
      // the fix in the copy, checked and put on Ready again
      b.edit((m) => fieldOf(m, 'Vans', { name: 'Plate', kind: 'text', about: 'Its plate.' }))
      const door = await b.call('shape', {
        action: 'add_fields',
        table: 'Vans',
        fields: [{ name: 'Plate', kind: 'text', about: 'Its number plate.' }],
      })
      await b.ready()
      const fix = b.cards().find((c) => c.call?.tool === READY)
      const plate = () => w.table('Vans').fields.some((f) => f.name === 'Plate')
      const before = plate()
      const ready = (await w.get(`/api/builds/${b.task}`)).body
      const done = w.world.cards.answer(fix?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      const said = await putIn(w.world, done, w.user.id)
      const after = (await w.get(`/api/builds/${b.task}`)).body
      return (
        !rows.refused &&
        shut.refused &&
        /This build is on[\s\S]*mend/.test(shut.text) &&
        vague.refused &&
        !begun.refused &&
        /a copy of Van stock as it is now/.test(begun.text) &&
        copied &&
        mid.stage === 'build' &&
        mid.mend === 'Vans need their plate' &&
        door.refused &&
        /belongs in the draft/.test(door.text) &&
        fix?.words === 'A fix to Van stock is ready' &&
        /What changes[\s\S]*Plate/.test(fix?.detail ?? '') &&
        ready.stage === 'ready' &&
        !before &&
        /The fix is in Van stock now/.test(said) &&
        plate() &&
        !existsSync(b.draft) &&
        after.stage === 'on' &&
        after.mend === null
      )
    },
    'after Turn it on a workflow of several steps says its first run once': async (w) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      b.write('scripts/vans/run.js', VANS)
      b.write('scripts/greet/run.js', GREET)
      b.write('workflows/count-and-greet.md', COUNT_AND_GREET)
      await b.call('run', { module: 'Van stock', workflow: 'Count and greet' })
      await b.ready()
      const ready = b.cards().find((c) => c.call?.tool === READY)
      const done = w.world.cards.answer(ready?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      await putIn(w.world, done, w.user.id)
      // its first run as the runner keeps it: the workflow's run, and a run of each step under it
      const m = w.world.shape.module('Van stock')
      const a = automations(w.world, m?.id).find((x) => x.name === 'Count and greet')
      const at = new Date().toISOString()
      const run = (id: string, words: string, parent: string | null, step: string | null) =>
        w.world.db
          .prepare(
            `INSERT INTO runs (id, automation_id, module_id, started_at, ended_at, state, words, parent, step)
             VALUES (?, ?, ?, ?, ?, 'ok', ?, ?, ?)`,
          )
          .run(id, a?.id ?? '', m?.id ?? '', at, at, words, parent, step)
      run('n_whole', 'Count: 1 van. Greet: said hello.', null, null)
      run('n_count', '1 van.', 'n_whole', 'Count')
      run('n_greet', 'Said hello.', 'n_whole', 'Greet')
      const view = await w.get(`/api/builds/${b.task}`)
      const first = view.body.firstRuns as { name: string; words: string }[]
      return (
        view.body.stage === 'on' &&
        first.length === 1 &&
        first[0]?.name === 'Count and greet' &&
        /Count: 1 van/.test(first[0].words)
      )
    },
    'a draft that cannot go in stays, and the build is not on': async (w) => {
      const b = aBuild(w)
      await b.begun()
      b.write('module.yaml', KIT)
      await b.ready()
      const ready = b.cards().find((c) => c.call?.tool === READY)
      // another module took the table's name while Ready waited
      const bakery = w.table('Suppliers').module
      w.world.shape.makeTable(bakery.id, 'Vans', [{ name: 'Name', kind: 'text' }], {
        actor: { kind: 'person', id: w.user.id },
        user: w.user.id,
      })
      const done = w.world.cards.answer(ready?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      const said = await putIn(w.world, done, w.user.id)
      const view = await w.get(`/api/builds/${b.task}`)
      return (
        /could not put the module in/.test(said) &&
        /already a table called Vans/.test(said) &&
        !w.world.shape.module('Van stock') &&
        existsSync(b.draft) &&
        view.body.stage === 'ready'
      )
    },
    'Turn it on brings a change in, leaves what changed meanwhile, and deletes nothing': async (
      w,
    ) => {
      const b = aBuild(w, 'Bakery')
      await b.begun()
      const bakery = w.table('Suppliers').module
      const rows = w.world.records.list(w.table('Suppliers').id).length
      const counter = automations(w.world, bakery.id).find((a) => a.file === 'workflows/counter.md')
      // the change: a field more and one fewer, a workflow, a row it ships, its notes rewritten
      b.edit((m) => {
        fieldOf(m, 'Suppliers', { name: 'Phone', kind: 'text', about: 'Their number.' })
        const t = m.tables.find((x) => x.name === 'Suppliers')
        if (t) t.fields = t.fields.filter((f) => f.name !== 'Email')
      })
      b.write('scripts/suppliers/run.js', COUNT)
      b.write('workflows/count-the-suppliers.md', DAILY)
      b.write('setup.yaml', 'Suppliers:\n  - key: hill\n    values: { Name: Hill Street Dairy }\n')
      b.write('NOTES.md', '# Bakery\n\nThe build’s notes.\n')
      // meanwhile someone rewrote the module's own notes: theirs stands
      writeFileSync(join(bakery.dir, 'NOTES.md'), '# Bakery\n\nWritten while the build was open.\n')
      noteDraftTried(w.world, b.task, b.draft, {
        scripts: ['scripts/suppliers/run.js'],
        workflow: 'Count the suppliers',
        whole: true,
      })
      const put = await b.ready()
      const ready = b.cards().find((c) => c.call?.tool === READY)
      const stays = /Stays as it is[\s\S]*its notes/.test(ready?.detail ?? '')
      const done = w.world.cards.answer(ready?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      const said = await putIn(w.world, done, w.user.id)
      const fields = w.table('Suppliers').fields.map((f) => f.name)
      const flows = automations(w.world, bakery.id)
      const view = await w.get(`/api/builds/${b.task}`)
      return (
        !put.refused &&
        stays &&
        /The change is in Bakery now/.test(said) &&
        /NOTES\.md/.test(said) &&
        /Turned on Count the suppliers/.test(said) &&
        fields.includes('Phone') &&
        fields.includes('Email') &&
        flows.find((a) => a.name === 'Count the suppliers')?.state === 'on' &&
        flows.find((a) => a.file === 'workflows/counter.md')?.state === counter?.state &&
        w.world.records.list(w.table('Suppliers').id).length === rows + 1 &&
        /Written while the build was open/.test(
          readFileSync(join(bakery.dir, 'NOTES.md'), 'utf8'),
        ) &&
        existsSync(join(bakery.dir, 'workflows', 'count-the-suppliers.md')) &&
        installedKits(w.world).some((k) => k.module === bakery.id && k.version === '0.1.0') &&
        !existsSync(b.draft) &&
        view.body.stage === 'on'
      )
    },
    'a change to a kit someone else keeps is told to them': async (w) => {
      const b = aBuild(w, 'Supply')
      await b.begun()
      b.edit((m) => fieldOf(m, 'Parts', { name: 'Bin', kind: 'text', about: 'Where it is kept.' }))
      b.write('NOTES.md', '# Supply\n\nParts say where they are kept.\n')
      await b.ready()
      const ready = b.cards().find((c) => c.call?.tool === READY)
      const done = w.world.cards.answer(ready?.id ?? '', 'Turn it on', {
        kind: 'person',
        id: w.user.id,
      })
      await putIn(w.world, done, w.user.id)
      const told = one<{ n: number }>(
        w.world.db,
        'SELECT count(*) AS n FROM kit_changes WHERE module_id = ?',
        w.table('Parts').module.id,
      )
      return w.table('Parts').fields.some((f) => f.name === 'Bin') && told?.n === 1
    },
  },
})

rule('D19', 'a build is deleted midway on the person’s word, what it made with it or kept', {
  cases: {
    'the flow shows where it stands; Delete stops it and takes what it made only when asked':
      async (w) => {
        const b = aBuild(w)
        b.asked()
        await b.call('build', { action: 'brief', brief: BRIEF })
        const briefing = await w.get(`/api/builds/${b.task}`)
        b.answer(b.cards()[0], 'Build it')
        b.write('module.yaml', KIT)
        const building = await w.get(`/api/builds/${b.task}`)
        // midway, a new module's build has made nothing in the firm's world: its draft goes
        const dropped = await w.post(`/api/builds/${b.task}/delete`, { made: 'keep' })
        const nothing = !existsSync(b.draft) && !w.world.shape.module('Van stock')
        // one turned on made its module: that goes only when the person says so
        const again = aBuild(w)
        await again.begun({ ...BRIEF, name: 'Van checks' })
        again.write('module.yaml', KIT.replace('name: Van stock', 'name: Van checks'))
        await again.ready()
        const ready = again.cards().find((c) => c.call?.tool === READY)
        const done = w.world.cards.answer(ready?.id ?? '', 'Turn it on', {
          kind: 'person',
          id: w.user.id,
        })
        await putIn(w.world, done, w.user.id)
        const made = !!w.world.shape.module('Van checks')
        const gone = await w.post(`/api/builds/${again.task}/delete`, { made: 'delete' })
        // a build and its steps never show among the person's tasks
        const open = await w.get('/api/tasks?list=open')
        return (
          briefing.body.stage === 'brief' &&
          (briefing.body.brief as { checks: string[] }).checks.length === 2 &&
          building.body.stage === 'build' &&
          (building.body.made as unknown[]).length === 0 &&
          dropped.status === 200 &&
          nothing &&
          !w.world.tasks.get(b.task) &&
          made &&
          gone.status === 200 &&
          !w.world.shape.module('Van checks') &&
          /Deleted the build/.test(String(gone.body.words)) &&
          (open.body.lines as unknown[]).length === 0
        )
      },
  },
})
