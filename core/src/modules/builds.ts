// A build on New module (the Module builder redesign, step 3): the person's words become a task,
// "Build a module: …", which the Module builder works in its own thread. Two cards hold it: the
// brief, before anything is built (Build it), and Ready, before anything runs (Turn it on). Code
// holds three walls: nothing of the module is made before the brief is answered Build it; an
// automation kept in a build waits paused until Turn it on; Ready lists every check of the brief,
// each proven, failed or not provable with why. A new module is built in a draft (build-draft.ts):
// from Build it its files are written there, the doors on the firm's world stay shut to the build,
// and Turn it on puts the draft in.

import { join } from 'node:path'
import { ASKED, type Card } from '../world/cards.ts'
import { all, run } from '../world/db.ts'
import type { Actor } from '../world/journal.ts'
import { Refused } from '../world/kinds.ts'
import { BUILD_TITLE, taskOfTurn } from '../world/tasks/types.ts'
import type { World } from '../world/world.ts'
import { automations, isWorkflowFile, stepScripts, whenWords } from './automations.ts'
import { type Brief, briefDetail, bullets, partOf } from './brief.ts'
import {
  builtFlows,
  builtFrom,
  draftDir,
  draftFlows,
  draftFlowTried,
  draftManifest,
  draftProblems,
  hasDraft,
} from './build-draft.ts'
import { changeBase, changeSummary, flowAsBefore } from './draft-change.ts'

// what New module puts before the person's words in the task's title (window/src/NewModule.tsx)
export { BUILD_TITLE }
export const BRIEF = 'build_brief'
export const READY = 'build_ready'
export const BUILD_IT = 'Build it'
export const TURN_IT_ON = 'Turn it on'

// A build started anywhere but New module's own Send (the Chief of staff handing a module on): a
// task for the Module builder, titled as New module titles one, the person's own words first.
export function startBuild(
  world: World,
  b: {
    words: string
    known: string
    builder: string
    by: { actor: Actor; user: string }
    module?: { id: string; name: string } | null // a change to a module that is there
  },
): string {
  const m = b.module
  const t = world.tasks.add(
    {
      title: `${BUILD_TITLE}${m ? `Change ${m.name}: ` : ''}${b.words.split('\n')[0]?.slice(0, 60) ?? ''}`,
      notes: `${m ? `Change the module ${m.name}: ` : ''}${b.words}\n\nWhat the Chief of staff knew when it handed this on: ${b.known}`,
      owner: { kind: 'alpha', id: b.builder },
      ...(m ? { on: { module: m.id } } : {}),
    },
    b.by,
  )
  return t.id
}

// A change to a module that is there (Change this module, step 5): the build sits on that module.
export const changeOf = (world: World, task: string): string | null =>
  world.tasks.get(task)?.place.module ?? null

// The build a turn is part of: its task, when that task is one New module made.
export function buildOf(world: World, turn: string | null | undefined): string | null {
  const id = taskOfTurn(turn)
  const t = id ? world.tasks.get(id) : undefined
  return t?.title.startsWith(BUILD_TITLE) ? t.id : null
}

// A build's cards of one kind (its brief, or Ready), newest first.
export function cardsOf(world: World, task: string, tool: string): Card[] {
  return all<{ id: string }>(
    world.db,
    'SELECT id FROM cards WHERE turn_id LIKE ? ORDER BY created_at DESC, rowid DESC',
    `task:${task}:%`,
  )
    .flatMap((c) => world.cards.get(c.id) ?? [])
    .filter((c) => c.call?.tool === tool)
}

// Ready: what was not done and why, first; what was built; every check of the brief with its
// result; what it needs from the person.
export interface Ready {
  not_done?: string | undefined
  built: string[]
  checks: { check: string; result: 'passed' | 'failed' | 'cannot prove'; how: string }[]
  needs?: string | undefined
  // a change made in a draft, as code works it out: what Turn it on changes in the module, and
  // what of the module stays as it is because it changed since the build began
  changes?: string[] | undefined
  kept?: string[] | undefined
}

// A build Set up Alpha started: the person already said yes to its playback there.
export const agreedBefore = (world: World, task: string) =>
  /said yes to its playback in Set up Alpha/i.test(world.tasks.get(task)?.notes ?? '')

// The brief of a build Set up Alpha started, kept without a card: its newest.
export function keptBrief(world: World, task: string): Brief | null {
  const line = all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'noted' AND turn_id LIKE ? ORDER BY id DESC LIMIT 50",
    `task:${task}:%`,
  )
    .map((l) => JSON.parse(l.data) as { brief?: Brief })
    .find((d) => d.brief)
  return line?.brief ?? null
}

// The brief the person said Build it to, newest first; a build Set up Alpha started was agreed
// there, its brief kept without a card (or none yet).
export function agreedBrief(
  world: World,
  task: string,
): { name: string | null; checks: string[]; workflows: Brief['workflows'] } | null {
  const card = cardsOf(world, task, BRIEF).find((c) => c.answer === BUILD_IT)
  const b = card ? (card.call?.input as Brief | undefined) : keptBrief(world, task)
  if (!card && !agreedBefore(world, task)) return null
  return { name: b?.name ?? null, checks: b?.checks ?? [], workflows: b?.workflows }
}

// A build's own questions about the work (the ask tool's plain cards), oldest first.
export function questionsOf(world: World, task: string): Card[] {
  return all<{ id: string }>(
    world.db,
    'SELECT id FROM cards WHERE turn_id LIKE ? ORDER BY created_at, rowid',
    `task:${task}:%`,
  )
    .flatMap((c) => world.cards.get(c.id) ?? [])
    .filter((c) => c.kind === 'question' && (!c.call || c.call.tool === ASKED))
}

// A wall: in a build, one question at a time (step 3b, Kenil: "it didn't ask me any questions,
// jumped straight to plan"): a question waits for its answer before the next is put.
export function refuseSecondQuestion(world: World, turn: string | null | undefined): void {
  const task = buildOf(world, turn)
  const waiting = task ? questionsOf(world, task).find((c) => c.state === 'waiting') : undefined
  if (waiting)
    throw new Refused(
      `One question at a time: “${waiting.words}” waits for the person. End your turn; their answer comes as a message, and the next question or the brief comes after it.`,
    )
}

// The draft a turn's build works in, while it is being built: its folder is there and it is not
// on yet.
export function draftOf(
  world: World,
  turn: string | null | undefined,
): { task: string; dir: string } | null {
  const task = buildOf(world, turn)
  return task && hasDraft(world, task) && !turnedOn(world, task)
    ? { task, dir: draftDir(world, task) }
    : null
}

// What the file wall is told of drafts for a desk: where they all are, and the one that is this
// desk's own to write, when its thread is a build working in its draft.
export const draftsOf = (world: World, root: string, lane: string | null) => ({
  root,
  own: lane && draftOf(world, `task:${lane}:0`) ? join(root, lane) : null,
})

// How a build in a draft is told to work, where it reaches for a door on the firm's world.
export const DRAFT_WAY =
  'tables, fields and lists in module.yaml; the rows and lines it ships in setup.yaml; its files in workflows/, scripts/, pages/, tests/ and NOTES.md, written with your file tools. Check the whole of it with the build tool (check), and try a workflow with run'

// A wall: in a build, nothing of the module is made before its brief is answered Build it; and a
// build that works in a draft makes nothing in the firm's world until the person's Turn it on.
export function refuseBeforeBrief(
  world: World,
  turn: string | null | undefined,
  what: string,
): void {
  const task = buildOf(world, turn)
  if (!task) return
  if (!agreedBrief(world, task))
    throw new Refused(
      `Nothing is built before the brief: ${what} waits until the person answers the brief Build it. Look first, ask about the work, then put the brief on a card (the build tool's brief).`,
    )
  const draft = draftOf(world, turn)
  if (draft)
    throw new Refused(
      `This build writes its module in its draft (${draft.dir}), and the person's Alpha changes only at their Turn it on: ${what} belongs in the draft. There: ${DRAFT_WAY}.`,
    )
}

// A wall: in a build whose brief the person answered says nothing runs by itself, no new workflow is
// kept: what runs by itself is drawn on a brief they answer first (rules D16).
export function refuseUndrawn(
  world: World,
  turn: string | null | undefined,
  module: string,
  rel: string,
): void {
  const task = buildOf(world, turn)
  if (!task || !isWorkflowFile(rel) || automations(world, module).some((a) => a.file === rel))
    return
  if (agreedBrief(world, task)?.workflows?.length !== 0) return
  throw new Refused(
    `The brief they answered says nothing runs by itself, so ${rel} is not part of it: put the changed brief, with this workflow drawn on it, on a new card (the build tool's brief).`,
  )
}

// Whether a build has been turned on: its Ready answered Turn it on, and, for one that works in a
// draft, the draft gone in (a draft still there was not put in: its Turn it on did not finish).
export const turnedOn = (world: World, task: string): boolean =>
  cardsOf(world, task, READY).some((c) => c.answer === TURN_IT_ON) &&
  (!hasDraft(world, task) || !!builtFrom(world, task))

// A wall: Ready lists every check of the brief the person answered, each with its result and how
// it was proven, or why it could not be. The lines it is missing, or none.
export function missingChecks(
  world: World,
  task: string,
  given: { check: string; result: string; how: string }[],
): string[] {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9£$€%]+/g, ' ')
      .trim()
  const said = given.filter((g) => g.how.trim()).map((g) => norm(g.check))
  return (agreedBrief(world, task)?.checks ?? []).filter(
    (c) => !said.some((s) => s === norm(c) || s.includes(norm(c)) || norm(c).includes(s)),
  )
}

// The automations kept in a build's turns, by their module and file.
const keptIn = (world: World, task: string) =>
  all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'kept' AND turn_id LIKE ?",
    `task:${task}:%`,
  ).map((l) => JSON.parse(l.data) as { module?: string; path?: string })

// Those a build kept through the doors, and those of the module its draft became.
export function buildAutomations(world: World, task: string): ReturnType<typeof automations> {
  const kept = keptIn(world, task)
  const built = builtFrom(world, task)
  // a change's are the workflows it added or changed, never the rest of its module's
  const flows = builtFlows(world, task)
  return automations(world).filter(
    (a) =>
      (built && a.module === built && (!flows || flows.includes(a.file))) ||
      kept.some((k) => k.module === a.module && k.path === a.file),
  )
}

// The modules a build kept anything in, by the turn it is asked in.
export function buildModules(world: World, turn: string | null | undefined): string[] {
  const task = buildOf(world, turn)
  return task ? [...new Set(keptIn(world, task).flatMap((k) => (k.module ? [k.module] : [])))] : []
}

// A draft's workflows as Ready and the build's page draw them: each with when it starts, its steps
// in order, and whether a try ran it from start to end as its code is now.
export function draftWorkflows(
  world: World,
  task: string,
): { name: string; starts: string; steps: string[]; tried: boolean }[] {
  const dir = draftDir(world, task)
  // in a change, only the workflows it adds or changes: the rest run as they did
  return draftFlows(dir)
    .filter((a) => !flowAsBefore(world, task, a))
    .map((a) => ({
      name: a.name,
      starts: a.trigger ? whenWords(a.trigger) : '',
      steps: a.steps.map((s) => s.name),
      tried: draftFlowTried(world, task, dir, a),
    }))
}

// A wall: an automation kept in a build waits paused until the person turns the build on. The
// words keep says, or none outside a build or once it is on.
export function holdForBuild(
  world: World,
  turn: string | null | undefined,
  module: string,
  rel: string,
): string | null {
  const task = buildOf(world, turn)
  if (!task || turnedOn(world, task)) return null
  const a = automations(world, module).find((x) => x.file === rel)
  if (!a) return null
  if (a.state === 'on' || heldForBuild(world, a.id) !== task) {
    run(world.db, "UPDATE automations SET state = 'paused' WHERE id = ?", a.id)
    world.line({
      actor: { kind: 'alpha' },
      kind: 'automation',
      words: `${a.name} waits, paused, until the build is turned on.`,
      data: { automation: a.id, state: 'paused', build: task },
      module,
    })
  }
  return `${a.name} stays paused until the person presses Turn it on, on the build's Ready card.`
}

// The build an automation waits on, paused until its Turn it on: its newest state line's, while
// that build is not on.
export function heldForBuild(world: World, automation: string): string | null {
  const last = all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'automation' ORDER BY id DESC LIMIT 300",
  )
    .map((l) => JSON.parse(l.data) as { automation?: string; build?: string })
    .find((d) => d.automation === automation)
  return last?.build && !turnedOn(world, last.build) ? last.build : null
}

// Turn it on, as the person: each automation the build kept goes on, but one whose code no try
// has passed since it last changed (rules D15). What it says.
export function turnOn(
  world: World,
  task: string,
  user: string,
  tried: (id: string) => boolean,
): string {
  const on: string[] = []
  const held: string[] = []
  for (const a of buildAutomations(world, task)) {
    if (a.state === 'on') continue
    if (stepScripts(a).length && !tried(a.id)) {
      held.push(a.name)
      continue
    }
    run(world.db, "UPDATE automations SET state = 'on' WHERE id = ?", a.id)
    world.line({
      actor: { kind: 'person', id: user },
      kind: 'automation',
      words: `Turned on ${a.name}.`,
      data: { automation: a.id, state: 'on', build: task },
      user,
      module: a.module,
    })
    on.push(a.name)
  }
  return [
    on.length ? `Turned on ${on.join(', ')}.` : 'Nothing to turn on.',
    held.length ? `${held.join(', ')} stays paused: no try of its code has passed yet.` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

// What Turn it on will switch on, and what stays paused untried (rules D15), as code works it out.
export function turnOnWords(world: World, task: string, tried: (id: string) => boolean): string {
  // a draft not in yet: Turn it on puts it in, then switches on what was tried from start to end
  if (hasDraft(world, task) && !builtFrom(world, task)) {
    const m = draftManifest(draftDir(world, task))
    const name = typeof m === 'string' ? 'the module' : (m.title ?? m.name)
    const flows = draftWorkflows(world, task)
    const on = flows.filter((f) => f.tried).map((f) => f.name)
    const untried = flows.filter((f) => !f.tried).map((f) => f.name)
    const changing = changeBase(world, task)
    return [
      changing ? `Brings the change into ${name}.` : `Puts ${name} in your Alpha.`,
      on.length
        ? `Switches on ${on.join(', ')}.`
        : flows.length || changing
          ? ''
          : 'Nothing in it runs by itself.',
      untried.length
        ? `${untried.join(', ')} stays paused: no try has run it from start to end yet.`
        : '',
    ]
      .filter(Boolean)
      .join(' ')
  }
  const held = buildAutomations(world, task).filter((a) => a.state !== 'on')
  const on = held.filter((a) => !stepScripts(a).length || tried(a.id)).map((a) => a.name)
  const untried = held.filter((a) => stepScripts(a).length && !tried(a.id)).map((a) => a.name)
  if (!on.length && !untried.length)
    return 'Nothing runs by itself in it: Turn it on finishes the build.'
  return [
    on.length ? `Switches on ${on.join(', ')}.` : '',
    untried.length ? `${untried.join(', ')} stays paused: no try of its code has passed yet.` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

// Ready, put to the person on one card answered Turn it on: refused before the brief is agreed, and
// unless it lists every check of that brief with its result and how. Code adds what Turn it on
// switches on, and what stays paused untried (rules D15).
export function openReady(
  world: World,
  turn: string | null | undefined,
  r: Ready,
  by: { actor: Actor; user: string },
  tried: (id: string) => boolean,
  behind: string[] = [], // steps whose words are older than their scripts (rules W9, does.ts)
  whole: (id: string) => boolean = tried, // whether a workflow was tried from start to end
  faults: string[] | null = null, // what putting its draft in would refuse (draft-check.ts)
): string {
  const task = buildOf(world, turn)
  if (!task) throw new Refused('Ready is for a build on New module, in its own thread.')
  if (!agreedBrief(world, task))
    throw new Refused(
      "Ready comes after the brief: put the brief on a card first (the build tool's brief), and build once the person answers it Build it.",
    )
  const missing = missingChecks(world, task, r.checks)
  if (missing.length)
    throw new Refused(
      `Ready lists every check of the brief the person answered, each with its result and how it was proven, or why it could not be. It leaves out: ${missing.map((m) => `“${m}”`).join(', ')}.`,
    )
  const draft = hasDraft(world, task) ? draftDir(world, task) : null
  if (draft) {
    // a draft that the check faults cannot go in, so it gets no Ready (the core plan, B4)
    const problems = faults ?? draftProblems(world, draft, changeBase(world, task)?.module)
    if (problems.length)
      throw new Refused(
        `The draft cannot go in as it is: ${problems.join(' ')} Fix it, check again (the build tool's check), and put Ready on its card when the check finds nothing.`,
      )
    // each workflow is run from its first step to its last before it is handed over (rules D17)
    const untried = draftWorkflows(world, task).filter((f) => !f.tried)
    if (untried.length)
      throw new Refused(
        `Try ${untried.map((f) => f.name).join(' and ')} from start to end first (the run tool, workflow: its name, no step, on made-up rows its first step finds), and see that each step hands the next what it needs: Ready comes once a try of the whole, as its code is now, has passed.`,
      )
  }
  // a change says what it changes, worked out from its draft; one that changes nothing is not ready
  const change = draft && changeBase(world, task) ? changeSummary(world, task) : null
  if (change && !change.changes.length)
    throw new Refused(
      'The draft is still as the module was when it was copied: it changes nothing yet. Make the change in the draft, check it, then put Ready.',
    )
  // what it built is tried before it is handed over, so Turn it on switches on all of it (rules
  // D17, the workflows design's call 6)
  const untried = buildAutomations(world, task).filter(
    (a) => a.state !== 'on' && stepScripts(a).length && !tried(a.id),
  )
  if (untried.length)
    throw new Refused(
      `Try ${untried.map((a) => a.name).join(' and ')} first (the run tool, on made-up rows), and fix what fails: Ready comes once a try of what it runs, as its code is now, has passed.`,
    )
  // and a workflow of several steps from its first to its last, since steps that each work alone
  // may still hand the next one nothing (the workflows design, call 12)
  const parts = buildAutomations(world, task).filter((a) => stepScripts(a).length && !whole(a.id))
  if (parts.length)
    throw new Refused(
      `Try ${parts.map((a) => a.name).join(' and ')} from start to end first (the run tool, workflow: its name, no step, on made-up rows its first step finds), and see that each step hands the next what it needs: Ready comes once a try of the whole, as its steps are now, has passed.`,
    )
  // what a step does is said as its code is now (rules W9)
  if (behind.length) throw new Refused(behind.join(' '))
  // a module that works is what Ready hands over (Kenil, 2 Dec): a check that failed is fixed first,
  // and stays failed only with what could not be fixed, and why, said
  const failed = r.checks.filter((c) => c.result === 'failed')
  if (failed.length && !r.not_done?.trim())
    throw new Refused(
      `A check failed (${failed.map((c) => `“${c.check}”`).join(', ')}): fix it and prove it again, and put Ready on its card when it works. Only when you cannot fix it, say what and why in not_done.`,
    )
  // named as the brief named it; the task's title is the person's first words
  const name =
    agreedBrief(world, task)?.name ?? (world.tasks.get(task)?.title ?? '').slice(BUILD_TITLE.length)
  const mark = { passed: '✓', failed: '✗', 'cannot prove': '–' } as const
  // each workflow it built, as its steps in order
  const flows = draft
    ? draftWorkflows(world, task).map((f) => `**${f.name}**, ${f.starts}: ${f.steps.join(' → ')}`)
    : buildAutomations(world, task).map(
        (a) => `**${a.name}**, ${whenWords(a.trigger)}: ${a.steps.map((s) => s.name).join(' → ')}`,
      )
  const detail = [
    ...(r.not_done?.trim() ? [`**What was not done, and why**\n\n${r.not_done.trim()}`] : []),
    ...(r.built.length ? [`**What was built**\n\n${bullets(r.built)}`] : []),
    `**How we know it works**\n\n${r.checks
      .map(
        (c) =>
          `- ${mark[c.result]} ${c.check.trim()}: ${c.result === 'cannot prove' ? 'could not be proven' : c.result}. ${c.how.trim()}`,
      )
      .join('\n')}`,
    ...(r.needs?.trim() ? [`**What it needs from you**\n\n${r.needs.trim()}`] : []),
    ...(change ? [`**What changes**\n\n${bullets(change.changes)}`] : []),
    ...(change?.kept.length
      ? [
          `**Stays as it is**\n\nChanged since this build began, so left alone: ${change.kept.join(', ')}`,
        ]
      : []),
    `**Turn it on**\n\n${turnOnWords(world, task, tried)}${flows.length ? `\n\n${bullets(flows)}` : ''}`,
  ].join('\n\n')
  for (const c of cardsOf(world, task, READY).filter((x) => x.state === 'waiting'))
    world.cards.withdraw(c.id, by.actor, 'A newer Ready takes its place.')
  const card = world.cards.open({
    kind: 'question',
    words: `${name.trim() || 'The module'} is ready`,
    detail,
    options: [TURN_IT_ON],
    call: {
      tool: READY,
      input: { task, ...r, ...(change ? { changes: change.changes, kept: change.kept } : {}) },
    },
    actor: by.actor,
    user: by.user,
    turn: turn ?? null,
  })
  return draft
    ? `Ready is on a card (${card.id}). ${change ? 'The module is as it was' : "Nothing of the build is in the person's Alpha"} until they press Turn it on.`
    : `Ready is on a card (${card.id}). Nothing of the build runs until the person presses Turn it on.`
}

// Where a build stands, in the person's words, for Under way on New module.
export function buildStands(world: World, task: string): string {
  if (turnedOn(world, task)) return 'On'
  const waiting = all<{ id: string }>(
    world.db,
    "SELECT id FROM cards WHERE turn_id LIKE ? AND state = 'waiting'",
    `task:${task}:%`,
  ).flatMap((c) => world.cards.get(c.id) ?? [])
  if (waiting.some((c) => c.call?.tool === READY)) return 'Ready: waits for your Turn it on'
  if (waiting.some((c) => c.call?.tool === BRIEF)) return 'The brief waits for you'
  if (waiting.length) return 'A question waits for you'
  const steps = world.tasks.list({ parent: task })
  if (agreedBrief(world, task) && steps.length) {
    const done = steps.filter((t) => t.state === 'done').length
    return `Building: ${done} of ${steps.length} steps done`
  }
  return 'Looking into it'
}
