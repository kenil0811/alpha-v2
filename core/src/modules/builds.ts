// A build on New module (the Module builder redesign, step 3): the person's words become a task,
// "Build a module: …", which the Module builder works in its own thread. Two cards hold it: the
// brief, before anything is built (Build it), and Ready, before anything runs (Turn it on). Code
// holds three walls: nothing of the module is made before the brief is answered Build it; an
// automation kept in a build waits paused until Turn it on; Ready lists every check of the brief,
// each proven, failed or not provable with why.

import { ASKED, type Card } from '../world/cards.ts'
import { all, run } from '../world/db.ts'
import type { Actor } from '../world/journal.ts'
import { Refused } from '../world/kinds.ts'
import { BUILD_TITLE, taskOfTurn } from '../world/tasks/types.ts'
import type { World } from '../world/world.ts'
import { automations, stepScripts } from './automations.ts'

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

// A brief: the job in the person's words and how we'll know it works, always; the rest only where
// this module has something to say in it. Its steps are what will be built, each as the person will
// meet it, and become the build's steps on Build it.
// Read at a glance (Kenil, 2 Dec: "can't expect the user to be bombarded with so much info"): each
// part is one short line, with a few short points more for whoever opens it; kept short by the
// builder's own words, never a count in code (Kenil, 2 Dec: "i dont want it hardcoded").
export interface BriefPart {
  line: string
  more?: string[] | undefined
}

export interface Brief {
  name: string
  job: string
  checks: string[]
  steps: string[]
  keeps?: BriefPart | undefined
  does?: BriefPart | undefined
  see?: BriefPart | undefined
  needs?: BriefPart | undefined
  asks_first?: BriefPart | undefined
  found?: BriefPart | undefined
  chose?: BriefPart | undefined
  // what it knows before the brief (who uses it, how the work is done today, where the data is, how
  // often, what is decided from it, what working looks like), each with where it came from
  know?: Know[] | undefined
}

export interface Know {
  what: string
  answer: string
  from: 'you' | 'found' | 'assumed'
}

export const KNOW_FROM = { you: 'you said', found: 'found', assumed: 'assumed' } as const

// Ready: what was not done and why, first; what was built; every check of the brief with its
// result; what it needs from the person.
export interface Ready {
  not_done?: string | undefined
  built: string[]
  checks: { check: string; result: 'passed' | 'failed' | 'cannot prove'; how: string }[]
  needs?: string | undefined
}

// A build Set up Alpha started: the person already said yes to its playback there.
const agreedBefore = (world: World, task: string) =>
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
): { name: string | null; checks: string[] } | null {
  const card = cardsOf(world, task, BRIEF).find((c) => c.answer === BUILD_IT)
  const b = card ? (card.call?.input as Brief | undefined) : keptBrief(world, task)
  if (!card && !agreedBefore(world, task)) return null
  return { name: b?.name ?? null, checks: b?.checks ?? [] }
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

// A wall: in a build, nothing of the module is made before its brief is answered Build it.
export function refuseBeforeBrief(
  world: World,
  turn: string | null | undefined,
  what: string,
): void {
  const task = buildOf(world, turn)
  if (!task || agreedBrief(world, task)) return
  throw new Refused(
    `Nothing is built before the brief: ${what} waits until the person answers the brief Build it. Look first, ask about the work, then put the brief on a card (the build tool's brief).`,
  )
}

// Whether a build has been turned on: its Ready answered Turn it on.
export const turnedOn = (world: World, task: string): boolean =>
  cardsOf(world, task, READY).some((c) => c.answer === TURN_IT_ON)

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

export function buildAutomations(world: World, task: string): ReturnType<typeof automations> {
  const kept = keptIn(world, task)
  return automations(world).filter((a) =>
    kept.some((k) => k.module === a.module && k.path === a.file),
  )
}

// The modules a build kept anything in, by the turn it is asked in.
export function buildModules(world: World, turn: string | null | undefined): string[] {
  const task = buildOf(world, turn)
  return task ? [...new Set(keptIn(world, task).flatMap((k) => (k.module ? [k.module] : [])))] : []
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

// each part's label, short enough to sit beside its line
export const BRIEF_PARTS: [keyof Brief, string][] = [
  ['keeps', 'It keeps'],
  ['does', 'By itself'],
  ['see', 'You’ll see'],
  ['needs', 'It needs'],
  ['asks_first', 'It asks first'],
  ['found', 'I found'],
  ['chose', 'I chose'],
]

const bullets = (lines: string[]) => lines.map((l) => `- ${l.trim()}`).join('\n')

// A part as it was kept: one line and its points (a brief of before 2 Dec was a paragraph).
export const partOf = (v: unknown): BriefPart | null =>
  typeof v === 'string'
    ? v.trim()
      ? { line: v.trim() }
      : null
    : v && typeof v === 'object' && typeof (v as BriefPart).line === 'string'
      ? (v as BriefPart)
      : null

// The brief as its card shows it: the job, then each part this module has something to say in,
// one line with its points, then how we'll know it works.
export function briefDetail(b: Brief): string {
  return [
    `**The job:** ${b.job.trim()}`,
    ...BRIEF_PARTS.flatMap(([k, label]) => {
      const p = partOf(b[k])
      return p ? [`**${label}:** ${p.line}${p.more?.length ? `\n${bullets(p.more)}` : ''}`] : []
    }),
    ...(b.know?.length
      ? [
          `**What I know**\n${bullets(b.know.map((k) => `${k.what}: ${k.answer} (${KNOW_FROM[k.from] ?? k.from})`))}`,
        ]
      : []),
    `**How we’ll know it works**\n${bullets(b.checks)}`,
  ].join('\n\n')
}

// what counts as looking something up: the web, a site, the person's own files and connections
const RESEARCH = /^(WebSearch|WebFetch)$|__(look|browse|file)$|^mcp__(?!alpha__)/

// Whether a build has looked anything up yet, by its own steps.
function lookedUp(world: World, task: string): boolean {
  return world
    .lines({ turnPrefix: `task:${task}:`, kinds: ['call'], limit: 400 })
    .some((l) => RESEARCH.test((l.data as { tool?: string }).tool ?? ''))
}

// The brief, put to the person on one card answered Build it or in their own words; a newer brief
// takes the place of one still waiting. In a build Set up Alpha started the person already agreed,
// so it is kept as the build's brief without a card, and its steps made at once.
export function openBrief(
  world: World,
  turn: string | null | undefined,
  b: Brief,
  by: { actor: Actor; user: string },
): string {
  const task = buildOf(world, turn)
  if (!task)
    throw new Refused(
      'A brief is for a build on New module, in its own thread. Elsewhere, ask on a card as you would.',
    )
  if (!b.job.trim() || !b.name.trim()) throw new Refused('A brief names the module and its job.')
  if (!b.checks.some((c) => c.trim()))
    throw new Refused(
      'A brief says how we’ll know it works: each check a line the build will prove.',
    )
  if (!b.steps.some((x) => x.trim()))
    throw new Refused(
      'A brief says what will be built, in steps, each as the person will meet it (“a Report tab on each supplier”, “every morning at 7, read new invoices”).',
    )
  // the brief comes after the questions: none waiting, and at least one answered (Kenil's call B)
  const asked = questionsOf(world, task)
  const waiting = asked.find((c) => c.state === 'waiting')
  if (waiting)
    throw new Refused(
      `“${waiting.words}” waits for the person: the brief comes once they have answered it. End your turn.`,
    )
  // a change to a module that is there may need no question: its brief is the change, short
  const fresh = !agreedBefore(world, task) && !changeOf(world, task)
  if (fresh && !asked.some((c) => c.answer !== null))
    throw new Refused(
      'Ask about the work first: at least one question on a card, answered, before the brief (how it is done today, who does it, what goes wrong). One question at a time.',
    )
  // a new module is researched before its brief (Kenil, 2 Dec: "it needs to research more"): how
  // firms like theirs do this work, or a real sample of their own, said under found; and the brief
  // says what it knows and where each came from
  if (fresh && !lookedUp(world, task))
    throw new Refused(
      'Look it up first: search how firms like theirs do this work and what tends to go wrong, or open a real sample of their own (their mail, files, a site), then put what you found and where in found.',
    )
  if (fresh && !partOf(b.found))
    throw new Refused('Say under found what you looked up and found, and where.')
  if (fresh && !b.know?.length)
    throw new Refused(
      'Say what you know before the brief (know): who uses it, how the work is done today, where the data is, how often, what they decide from it, what working looks like, each with where it came from (you, found or assumed).',
    )
  const brief: Brief = {
    ...b,
    checks: b.checks.map((c) => c.trim()).filter(Boolean),
    steps: b.steps.map((x) => x.trim()).filter(Boolean),
  }
  if (agreedBefore(world, task) && !cardsOf(world, task, BRIEF).length) {
    world.line({
      actor: by.actor,
      kind: 'noted',
      words: `The brief for ${brief.name}, agreed in Set up Alpha.`,
      data: { build: task, brief },
      user: by.user,
      turn: turn ?? null,
    })
    return `The person already said yes to this in Set up Alpha, so the brief is kept without a card. ${stepWords(world, task, makeSteps(world, task, brief, by))}`
  }
  for (const c of cardsOf(world, task, BRIEF).filter((x) => x.state === 'waiting'))
    world.cards.withdraw(c.id, by.actor, 'A newer brief takes its place.')
  const card = world.cards.open({
    kind: 'question',
    words: `The brief for ${brief.name}`,
    detail: briefDetail(brief),
    options: [BUILD_IT],
    call: { tool: BRIEF, input: { task, ...brief } },
    actor: by.actor,
    user: by.user,
    turn: turn ?? null,
  })
  return `The brief is on a card (${card.id}). Nothing is built before the person answers it Build it; their own words change it, and the changed brief goes on a new card.`
}

// The build's steps, made from its brief once it is agreed: each a step of the build's task, for
// Alpha, ticked as its check passes. A build has one set; a newer brief's replace those not begun.
function makeSteps(
  world: World,
  task: string,
  b: Brief,
  by: { actor: Actor; user: string },
): string[] {
  const ctx = { actor: by.actor, user: by.user }
  const old = world.tasks.list({ parent: task })
  const begun = old.filter((t) => t.state !== 'todo')
  const fresh = old.filter((t) => t.state === 'todo')
  if (fresh.length)
    world.tasks.remove(
      fresh.map((t) => t.id),
      ctx,
    )
  const have = new Set(begun.map((t) => t.title.toLowerCase()))
  for (const title of b.steps)
    if (!have.has(title.toLowerCase()))
      world.tasks.add({ title, parent: task, owner: { kind: 'alpha', id: null } }, ctx)
  return world.tasks.list({ parent: task }).map((t) => t.id)
}

const stepWords = (world: World, task: string, ids: string[]) =>
  `The build's steps, in order: start each (task start) as you begin it, and mark it done (task done) when its check passes, so the person watches it go:\n${ids
    .map((id) => `- ${id}: ${world.tasks.get(id)?.title ?? ''}`)
    .join('\n')}`

// What Turn it on will switch on, and what stays paused untried (rules D15), as code works it out.
export function turnOnWords(world: World, task: string, tried: (id: string) => boolean): string {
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
  // what it built is tried before it is handed over, so Turn it on switches on all of it (rules
  // D17, the workflows design's call 6)
  const untried = buildAutomations(world, task).filter(
    (a) => a.state !== 'on' && stepScripts(a).length && !tried(a.id),
  )
  if (untried.length)
    throw new Refused(
      `Try ${untried.map((a) => a.name).join(' and ')} first (the run tool, on made-up rows), and fix what fails: Ready comes once a try of what it runs, as its code is now, has passed.`,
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
    `**Turn it on**\n\n${turnOnWords(world, task, tried)}`,
  ].join('\n\n')
  for (const c of cardsOf(world, task, READY).filter((x) => x.state === 'waiting'))
    world.cards.withdraw(c.id, by.actor, 'A newer Ready takes its place.')
  const card = world.cards.open({
    kind: 'question',
    words: `${name.trim() || 'The module'} is ready`,
    detail,
    options: [TURN_IT_ON],
    call: { tool: READY, input: { task, ...r } },
    actor: by.actor,
    user: by.user,
    turn: turn ?? null,
  })
  return `Ready is on a card (${card.id}). Nothing of the build runs until the person presses Turn it on.`
}

// A build's card answered, by the window or on the person's words in their chat: Build it makes
// the build's steps, Turn it on switches on what it kept. What the builder is told beside the
// answer, or nothing for another card.
export function afterBuildAnswer(
  world: World,
  card: Card,
  user: string,
  tried: (id: string) => boolean,
): string | null {
  const tool = card.call?.tool
  if (tool !== BRIEF && tool !== READY) return null
  const input = card.call?.input as { task: string } & Brief
  const by = { actor: { kind: 'person' as const, id: user }, user }
  if (tool === BRIEF && card.answer === BUILD_IT)
    return `Build it now. ${stepWords(world, input.task, makeSteps(world, input.task, input, by))}`
  if (tool === BRIEF)
    return 'Change the brief as they said, and put it on a new card: nothing is built before Build it.'
  if (card.answer === TURN_IT_ON)
    return `${turnOn(world, input.task, user, tried)} Say in a line what is on and when it first runs, and finish.`
  return 'Change what they said, prove it again, and put Ready on a new card.'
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
