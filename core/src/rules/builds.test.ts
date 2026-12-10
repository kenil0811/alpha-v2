// A build on New module (docs/rules.md, D16-D18): nothing of the module is made before the person
// answers its brief Build it; Ready lists every check of that brief; an automation kept in the build
// waits paused until the person's Turn it on, tried or not.
import { buildTools } from '../engine/tools/build.ts'
import type { Tooling } from '../engine/tools/common.ts'
import { deskTools } from '../engine/tools/desk.ts'
import { rowTools } from '../engine/tools/rows.ts'
import { shapeTools } from '../engine/tools/shape.ts'
import { automations } from '../modules/automations.ts'
import { afterBuildAnswer, BUILD_TITLE, READY } from '../modules/builds.ts'
import { keep } from '../modules/keep.ts'
import { automationTried, noteFlowTried, noteTried } from '../modules/tried.ts'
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

// A build New module started, its thread's turn, and the tools as its builder holds them there.
function aBuild(w: RuleWorld) {
  const task = w.world.tasks.add(
    { title: `${BUILD_TITLE}Van stock`, owner: { kind: 'alpha', id: null } },
    { actor: { kind: 'person', id: w.user.id }, user: w.user.id },
  )
  const turn = `task:${task.id}:1`
  w.here.current = { ...w.here.current, turn }
  const tooling = {
    world: w.world,
    here: w.here,
    hands: undefined,
    ctx: () => ({ actor: { kind: 'alpha' as const }, user: w.user.id, turn, said: null }),
  } as unknown as Tooling
  const tools = [
    ...shapeTools(tooling),
    ...rowTools(tooling),
    ...buildTools(tooling),
    ...deskTools(tooling),
  ]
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
  return { task: task.id, turn, call, cards, answer, question, asked, looked }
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
    'a table and a row wait for Build it, then go in': async (w) => {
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
      const later = await b.call('shape', TABLE)
      return (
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
        !later.refused &&
        !!w.world.shape.table('Vans') &&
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
        !made?.isError &&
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
      const ready = (checks: { check: string; result: string; how: string }[]) =>
        b.call('build', { action: 'ready', ready: { built: ['A list of vans'], checks } })
      const first = await ready([])
      b.asked()
      await b.call('build', { action: 'brief', brief: BRIEF })
      b.answer(b.cards()[0], 'Build it')
      const one = await ready([
        { check: 'Each van shows what it carries', result: 'passed', how: 'Looked at Van 1.' },
      ])
      const both = await ready([
        { check: 'Each van shows what it carries', result: 'passed', how: 'Looked at Van 1.' },
        {
          check: 'A part below its minimum is flagged',
          result: 'cannot prove',
          how: 'No part is below its minimum yet.',
        },
      ])
      // a check that failed reaches Ready only with what could not be fixed, and why
      const broken = await ready([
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
        /could not be proven/.test(card.detail ?? '')
      )
    },
    'Ready is refused while an automation the build kept has no passing try': async (w) => {
      const b = aBuild(w)
      b.asked()
      await b.call('build', { action: 'brief', brief: BRIEF })
      b.answer(b.cards()[0], 'Build it')
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: b.turn }
      await keep(w.world, bakery, 'scripts/suppliers/run.js', COUNT, ctx)
      await keep(w.world, bakery, 'workflows/count-the-suppliers.md', DAILY, ctx)
      const ready = () =>
        b.call('build', {
          action: 'ready',
          ready: {
            built: ['A count of the suppliers each morning'],
            checks: BRIEF.checks.map((check) => ({ check, result: 'passed', how: 'A test.' })),
          },
        })
      const untried = await ready()
      noteTried(w.world, bakery, 'scripts/suppliers/run.js', 'Count the suppliers')
      const tried = await ready()
      return (
        untried.refused &&
        /Try Count the suppliers first/.test(untried.text) &&
        !tried.refused &&
        !!b.cards().find((c) => c.call?.tool === READY)
      )
    },
    'Ready is refused while a workflow of several steps has no try from start to end': async (
      w,
    ) => {
      const b = aBuild(w)
      b.asked()
      await b.call('build', { action: 'brief', brief: BRIEF })
      b.answer(b.cards()[0], 'Build it')
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: b.turn }
      await keep(w.world, bakery, 'scripts/suppliers/run.js', COUNT, ctx)
      await keep(w.world, bakery, 'scripts/greet/run.js', GREET, ctx)
      await keep(w.world, bakery, 'workflows/count-and-greet.md', TWO, ctx)
      const ready = () =>
        b.call('build', {
          action: 'ready',
          ready: {
            built: ['A count of the suppliers each morning'],
            checks: BRIEF.checks.map((check) => ({ check, result: 'passed', how: 'A test.' })),
          },
        })
      // each step's script tried on its own is not the workflow tried
      noteTried(w.world, bakery, 'scripts/suppliers/run.js', 'Count')
      noteTried(w.world, bakery, 'scripts/greet/run.js', 'Greet')
      const apart = await ready()
      noteFlowTried(w.world, bakery, 'Count and greet')
      const whole = await ready()
      const card = b.cards().find((c) => c.call?.tool === READY)
      const view = await w.get(`/api/builds/${b.task}`)
      const flows = (view.body.ready as { workflows: { steps: unknown[]; tried: boolean }[] })
        .workflows
      // a script changed since is a workflow to try again
      await keep(w.world, bakery, 'scripts/greet/run.js', `${GREET}// again\n`, ctx)
      noteTried(w.world, bakery, 'scripts/greet/run.js', 'Greet')
      const stale = await ready()
      return (
        apart.refused &&
        /Try Count and greet from start to end first/.test(apart.text) &&
        !whole.refused &&
        /Count and greet\*\*, every day at 07:00: Count → Greet/.test(card?.detail ?? '') &&
        flows.length === 1 &&
        flows[0]?.steps.length === 2 &&
        flows[0].tried &&
        stale.refused
      )
    },
  },
})

rule('D18', 'an automation kept in a build waits paused until the person turns the build on', {
  cases: {
    'kept and tried in the build, it stays paused; Turn it on switches it on': async (w) => {
      const b = aBuild(w)
      b.asked()
      await b.call('build', { action: 'brief', brief: BRIEF })
      b.answer(b.cards()[0], 'Build it')
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: b.turn }
      await keep(w.world, bakery, 'scripts/suppliers/run.js', COUNT, ctx)
      noteTried(w.world, bakery, 'scripts/suppliers/run.js', 'Count the suppliers')
      const said = await keep(w.world, bakery, 'workflows/count-the-suppliers.md', DAILY, ctx)
      const state = () =>
        automations(w.world, bakery.id).find((a) => a.name === 'Count the suppliers')?.state
      const held = state()
      await b.call('build', {
        action: 'ready',
        ready: {
          built: ['A count of the suppliers each morning'],
          checks: BRIEF.checks.map((check) => ({ check, result: 'passed', how: 'A test.' })),
        },
      })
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
        await b.call('shape', TABLE)
        const building = await w.get(`/api/builds/${b.task}`)
        const kept = await w.post(`/api/builds/${b.task}/delete`, { made: 'keep' })
        const vansKept = !!w.world.shape.module('Van stock')
        const again = aBuild(w)
        again.asked()
        await again.call('build', { action: 'brief', brief: { ...BRIEF, name: 'Van checks' } })
        again.answer(again.cards()[0], 'Build it')
        await again.call('shape', { ...TABLE, module: 'Van checks', table: 'Checks' })
        const gone = await w.post(`/api/builds/${again.task}/delete`, { made: 'delete' })
        // a build and its steps never show among the person's tasks
        const open = await w.get('/api/tasks?list=open')
        return (
          briefing.body.stage === 'brief' &&
          (briefing.body.brief as { checks: string[] }).checks.length === 2 &&
          building.body.stage === 'build' &&
          (building.body.made as { name: string }[])[0]?.name === 'Van stock' &&
          kept.status === 200 &&
          vansKept &&
          !w.world.tasks.get(b.task) &&
          gone.status === 200 &&
          !w.world.shape.module('Van checks') &&
          /Deleted the build/.test(String(gone.body.words)) &&
          (open.body.lines as unknown[]).length === 0
        )
      },
  },
})
