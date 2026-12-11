// A build on New module (docs/rules.md, D16-D19): nothing of the module is made before the person
// answers its brief Build it; a new module is then written in its draft, and nothing of it is in
// the firm's world until their Turn it on puts it in; Ready lists every check of that brief; a
// change to a module that is there goes through the doors, its workflows paused until Turn it on.
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { fileWall } from '../engine/filewall.ts'
import { buildTools } from '../engine/tools/build.ts'
import type { Tooling } from '../engine/tools/common.ts'
import { deskTools } from '../engine/tools/desk.ts'
import { rowTools } from '../engine/tools/rows.ts'
import { runTools } from '../engine/tools/run.ts'
import { shapeTools } from '../engine/tools/shape.ts'
import { automations } from '../modules/automations.ts'
import { afterBuildAnswer } from '../modules/build-brief.ts'
import { draftDir, noteDraftTried } from '../modules/build-draft.ts'
import { BUILD_TITLE, READY } from '../modules/builds.ts'
import { keep } from '../modules/keep.ts'
import { installedKits } from '../modules/kits/index.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { automationTried, noteFlowTried, noteTried } from '../modules/tried.ts'
import { putIn } from '../modules/turn-on.ts'
import type { Card } from '../world/cards.ts'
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
    hands: { runner: new AutomationRunner(w.world, () => engine), browser: () => engine },
    ctx: () => ({ actor: { kind: 'alpha' as const }, user: w.user.id, turn, said: null }),
  } as unknown as Tooling
  const tools = [
    ...shapeTools(tooling),
    ...rowTools(tooling),
    ...buildTools(tooling),
    ...deskTools(tooling),
    ...runTools(tooling),
  ]
  // the build's draft, and a file written in it as the builder's file tools write one
  const draft = draftDir(w.world, task.id)
  const write = (rel: string, text: string) => {
    mkdirSync(dirname(join(draft, rel)), { recursive: true })
    writeFileSync(join(draft, rel), text)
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
    return afterBuildAnswer(w.world, done, w.user.id, (id) => automationTried(w.world, id))
  }
  // the brief answered Build it, after a question and something looked up
  const begun = async (brief: object = BRIEF) => {
    asked()
    await call('build', { action: 'brief', brief })
    return answer(cards()[0], 'Build it') ?? ''
  }
  const ready = (checks?: { check: string; result: string; how: string }[]) =>
    call('build', {
      action: 'ready',
      ready: {
        built: ['A list of vans'],
        checks:
          checks ?? BRIEF.checks.map((check) => ({ check, result: 'passed', how: 'A test.' })),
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
      // the brief comes after a question about the work, answered, and never beside one waiting
      const unasked = await b.call('build', { action: 'brief', brief: BRIEF })
      const first = b.question('How do you count a van’s stock today?')
      const second = await b.call('ask', { question: 'Who restocks the vans?' })
      const beside = await b.call('build', { action: 'brief', brief: BRIEF })
      w.world.cards.answer(first.id, 'By phone', { kind: 'person', id: w.user.id })
      // a new module's brief waits for something looked up
      const unresearched = await b.call('build', { action: 'brief', brief: BRIEF })
      b.looked()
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
        unresearched.refused &&
        /Look it up first/.test(unresearched.text) &&
        unasked.refused &&
        /Ask about the work first/.test(unasked.text) &&
        second.refused &&
        /One question at a time/.test(second.text) &&
        beside.refused &&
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
      // a change to a module that is there: built through the doors, on the module itself
      const b = aBuild(w, 'Bakery')
      b.asked()
      const { workflows, ...undrawn } = BRIEF
      const without = await b.call('build', { action: 'brief', brief: undrawn })
      const drawn = await b.call('build', { action: 'brief', brief: BRIEF })
      const card = b.cards()[0]
      const shown = /By itself[\s\S]*Count the suppliers.*every morning at 7[\s\S]*1\. Count/.test(
        card?.detail ?? '',
      )
      // a brief that said nothing runs by itself, answered: a workflow is not part of it
      await b.call('build', { action: 'brief', brief: { ...BRIEF, workflows: [] } })
      b.answer(b.cards()[0], 'Build it')
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: b.turn }
      await keep(w.world, bakery, 'scripts/suppliers/run.js', COUNT, ctx)
      const kept = await keep(w.world, bakery, 'workflows/count-the-suppliers.md', DAILY, ctx).then(
        () => '',
        (e: Error) => e.message,
      )
      return (
        workflows.length === 1 &&
        without.refused &&
        /Draw what it does by itself/.test(without.text) &&
        !drawn.refused &&
        shown &&
        /says nothing runs by itself/.test(kept)
      )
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
  cases: {
    'Ready is refused before the brief, and while it leaves a check out': async (w) => {
      const b = aBuild(w)
      const first = await b.ready([])
      await b.begun()
      b.write('module.yaml', KIT)
      const one = await b.ready([
        { check: 'Each van shows what it carries', result: 'passed', how: 'Looked at Van 1.' },
      ])
      const both = await b.ready([
        { check: 'Each van shows what it carries', result: 'passed', how: 'Looked at Van 1.' },
        {
          check: 'A part below its minimum is flagged',
          result: 'cannot prove',
          how: 'No part is below its minimum yet.',
        },
      ])
      // a check that failed reaches Ready only with what could not be fixed, and why
      const broken = await b.ready([
        { check: 'Each van shows what it carries', result: 'failed', how: 'Van 2 showed nothing.' },
        {
          check: 'A part below its minimum is flagged',
          result: 'passed',
          how: 'A test flags a made-up part.',
        },
      ])
      const card = b.cards().find((c) => c.call?.tool === READY)
      return (
        broken.refused &&
        /fix it and prove it again/.test(broken.text) &&
        first.refused &&
        /comes after the brief/.test(first.text) &&
        one.refused &&
        /A part below its minimum is flagged/.test(one.text) &&
        !both.refused &&
        !!card &&
        card.options[0] === 'Turn it on' &&
        /could not be proven/.test(card.detail ?? '') &&
        /Puts Van stock in your Alpha/.test(card.detail ?? '')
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
    'in a change to a module that is there, a kept workflow is tried before Ready': async (w) => {
      const b = aBuild(w, 'Bakery')
      await b.begun()
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: b.turn }
      await keep(w.world, bakery, 'scripts/suppliers/run.js', COUNT, ctx)
      await keep(w.world, bakery, 'scripts/greet/run.js', GREET, ctx)
      await keep(w.world, bakery, 'workflows/count-and-greet.md', TWO, ctx)
      const untried = await b.ready()
      noteTried(w.world, bakery, 'scripts/suppliers/run.js', 'Count')
      noteTried(w.world, bakery, 'scripts/greet/run.js', 'Greet')
      const apart = await b.ready()
      noteFlowTried(w.world, bakery, 'Count and greet')
      const whole = await b.ready()
      return (
        untried.refused &&
        /Try Count and greet first/.test(untried.text) &&
        apart.refused &&
        /from start to end first/.test(apart.text) &&
        !whole.refused
      )
    },
  },
})

rule('D18', 'nothing a build made runs until the person turns the build on', {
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
      // made here now: a door that was shut to the build opens on it, and it is no kit's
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
        !after.refused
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
    'in a change, a workflow kept and tried stays paused; Turn it on switches it on': async (w) => {
      const b = aBuild(w, 'Bakery')
      await b.begun()
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: b.turn }
      await keep(w.world, bakery, 'scripts/suppliers/run.js', COUNT, ctx)
      noteTried(w.world, bakery, 'scripts/suppliers/run.js', 'Count the suppliers')
      const said = await keep(w.world, bakery, 'workflows/count-the-suppliers.md', DAILY, ctx)
      const state = () =>
        automations(w.world, bakery.id).find((a) => a.name === 'Count the suppliers')?.state
      const held = state()
      await b.ready()
      const ready = b.cards().find((c) => c.call?.tool === READY)
      const switches = /Switches on Count the suppliers/.test(ready?.detail ?? '')
      const on = b.answer(ready, 'Turn it on') ?? ''
      return (
        held === 'paused' &&
        /stays paused until the person presses Turn it on/.test(JSON.stringify(said)) &&
        switches &&
        /Turned on Count the suppliers/.test(on) &&
        state() === 'on'
      )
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
