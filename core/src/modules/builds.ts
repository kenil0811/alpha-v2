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
  mendOf,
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

// Ready as its card keeps it: what was not done and why, first; what was built; every check of
// the brief with its result, as the tests that ran say it; what it needs from the person; and what
// code worked out from the draft (modules/build-ready.ts).
export interface Ready {
  not_done?: string | undefined
  built: string[]
  checks: { check: string; result: 'passed' | 'failed' | 'cannot prove'; how: string }[]
  needs?: string | undefined
  // a change made in a draft: what Turn it on changes in the module, and what of the module stays
  // as it is because it changed since the build began
  changes?: string[] | undefined
  kept?: string[] | undefined
  // a new module: what is in it, what arrives with it and what it reads, a line each
  holds?: { label: string; line: string }[] | undefined
  // what the builder assumed, where the person skipped the questions
  assumed?: string[] | undefined
  // each source it reads outside Alpha, read for real and compared, or why it could not be
  real?: { source: string; compared?: string; cannot?: string }[] | undefined
  // tests of the draft that fail and prove no check of the brief
  failing?: { name: string; why: string }[] | undefined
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

// What a person presses or types to have a build stop asking and build on its best guess.
export const SKIP = 'Skip the questions'
const SKIPPING = /^\s*(skip the questions|just build it)\b/i

// Whether the person skipped the build's questions: one of its question cards answered so, or
// their own first words asking for it. Its brief is then kept without a card, and Ready says what
// was assumed (the core plan, B6).
export const skipped = (world: World, task: string): boolean =>
  questionsOf(world, task).some((c) => SKIPPING.test(c.answer ?? '')) ||
  /\b(just build it|skip the questions)\b/i.test(
    (world.tasks.get(task)?.notes ?? '').split('\n\nWhat the Chief of staff knew')[0] ?? '',
  )

// The brief the person said Build it to, newest first; a build Set up Alpha started was agreed
// there, and one whose questions the person skipped is built on its builder's best guess: its
// brief is kept without a card (or none yet).
export function agreedBrief(
  world: World,
  task: string,
): { name: string | null; checks: string[]; workflows: Brief['workflows'] } | null {
  const card = cardsOf(world, task, BRIEF).find((c) => c.answer === BUILD_IT)
  const b = card ? (card.call?.input as Brief | undefined) : keptBrief(world, task)
  if (!card && !agreedBefore(world, task) && !(skipped(world, task) && b)) return null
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

// The draft a turn's build works in: its folder is there while it is built, until its Turn it on
// puts it in, and again while a fix is made once it is on (build-mend.ts).
export function draftOf(
  world: World,
  turn: string | null | undefined,
): { task: string; dir: string } | null {
  const task = buildOf(world, turn)
  return task && hasDraft(world, task) ? { task, dir: draftDir(world, task) } : null
}

// What the file wall is told of drafts for a desk: where they all are, the one that is this desk's
// own to write when its thread is a build working in its draft, and whether its build is on with no
// fix under way, when the module's folder is not its to write either.
export const draftsOf = (world: World, root: string, lane: string | null) => {
  const task = lane ? buildOf(world, `task:${lane}:0`) : null
  const own = task && hasDraft(world, task)
  return {
    root,
    own: own && lane ? join(root, lane) : null,
    on: !!task && !own && !!builtFrom(world, task),
  }
}

// How a build in a draft is told to work, where it reaches for a door on the firm's world.
export const DRAFT_WAY =
  'tables, fields and lists in module.yaml; the rows and lines it ships in setup.yaml; its files in workflows/, scripts/, pages/, tests/ and NOTES.md, written with your file tools. Check the whole of it with the build tool (check), and try a workflow with run'

// The words a build that is on hears where it reaches to change its module (build-mend.ts).
export const MEND_WAY =
  "A fix is made on a copy: the build tool's mend, saying in a line what is wrong; then check, try and Ready again, and their Turn it on brings it in"

// A wall: in a build, nothing of the module is made before its brief is answered Build it; a
// build that works in a draft makes nothing in the firm's world until the person's Turn it on; and
// once it is on, it changes its module only on a copy, the person's Turn it on again bringing that
// in (Kenil, 11 Dec). Their own rows (rows) still come in once it is on.
export function refuseBeforeBrief(
  world: World,
  turn: string | null | undefined,
  what: string,
  rows = false,
): void {
  const task = buildOf(world, turn)
  if (!task) return
  if (!agreedBrief(world, task))
    throw new Refused(
      `Nothing is built before the brief: ${what} waits until the person answers the brief Build it. Look first, ask about the work, then put the brief on a card (the build tool's brief).`,
    )
  const on = !!builtFrom(world, task)
  if (rows && on) return
  const draft = draftOf(world, turn)
  if (draft)
    throw new Refused(
      `This build writes its module in its draft (${draft.dir}), and the person's Alpha changes only at their Turn it on: ${what} belongs in the draft. There: ${DRAFT_WAY}.`,
    )
  if (on)
    throw new Refused(
      `This build is on, so ${what} would change the module under the person while it runs. ${MEND_WAY}. Their own rows still come in through the rows tool.`,
    )
}

// Whether a build has been turned on: its Ready answered Turn it on, and, for one that works in a
// draft, the draft gone in (a draft still there was not put in: its Turn it on did not finish).
export const turnedOn = (world: World, task: string): boolean =>
  cardsOf(world, task, READY).some((c) => c.answer === TURN_IT_ON) &&
  (!hasDraft(world, task) || !!builtFrom(world, task))

// The workflows a build made: those of the module its draft became, and for a change only the
// ones it added or changed, never the rest of its module's.
export function buildAutomations(world: World, task: string): ReturnType<typeof automations> {
  const built = builtFrom(world, task)
  const flows = builtFlows(world, task)
  return built ? automations(world, built).filter((a) => !flows || flows.includes(a.file)) : []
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

// Where a build stands, in the person's words, for Under way on New module.
export function buildStands(world: World, task: string): string {
  const waiting = all<{ id: string }>(
    world.db,
    "SELECT id FROM cards WHERE turn_id LIKE ? AND state = 'waiting'",
    `task:${task}:%`,
  ).flatMap((c) => world.cards.get(c.id) ?? [])
  if (mendOf(world, task))
    return waiting.some((c) => c.call?.tool === READY)
      ? 'A fix waits for your Turn it on'
      : 'Making a fix on a copy'
  if (turnedOn(world, task)) return 'On'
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
