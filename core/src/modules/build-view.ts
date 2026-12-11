// A build on New module as a flow (step 3b, Kenil, 2 Dec: "make this build interactive, rather
// than giving a huge text"): where it stands, what it looked at, the questions answered, what waits
// for the person now, the brief as its parts, the steps and Ready, from the build's own cards and
// lines; and a build stopped and deleted midway, with what it made or without.
import type { Card } from '../world/cards.ts'
import { all } from '../world/db.ts'
import type { WriteCtx } from '../world/shape/index.ts'
import type { Task } from '../world/tasks/index.ts'
import type { World } from '../world/world.ts'
import type { Brief } from './brief.ts'
import { mendOf } from './build-draft.ts'
import { turnOnWords } from './build-ready.ts'
import {
  agreedBrief,
  BRIEF,
  BUILD_TITLE,
  buildAutomations,
  cardsOf,
  questionsOf,
  READY,
  type Ready,
  turnedOn,
} from './builds.ts'

// what it looked at and looked up, as its steps' own words say it: the web, sites, the person's
// connections and tables, never its own files, skills or guide
const LOOKING = /^(WebSearch|WebFetch)$|__(look|browse|search|query|file)$|^mcp__(?!alpha__)/

// The lines of what it looked at, newest last, each once.
export function lookedAt(world: World, task: string): string[] {
  const seen = new Set<string>()
  for (const l of world.lines({ turnPrefix: `task:${task}:`, kinds: ['call'], limit: 400 })) {
    const tool = (l.data as { tool?: string }).tool ?? ''
    if (LOOKING.test(tool)) seen.add(l.words)
  }
  return [...seen].slice(-8)
}

// The person's own words: what New module sent, or what they said in the chat.
const wordsOf = (t: Task) =>
  (t.notes ?? t.title.slice(BUILD_TITLE.length)).split('\n\nWhat the Chief of staff knew')[0] ?? ''

const newest = (cards: Card[]) => cards[0] ?? null

export type Stage = 'understand' | 'brief' | 'build' | 'ready' | 'on'

export interface BuildParts {
  name: string | null // as the brief names it, once there is one
  words: string
  stage: Stage
  looked: string[]
  asked: { question: string; answer: string }[]
  waiting: Card | null
  brief: (Brief & { card: Card }) | null
  ready: (Ready & { card: Card; turnOn: string }) | null
  made: { id: string; name: string }[]
  mend: string | null // a fix under way once it is on: what was wrong
}

// A build as the flow draws it, from its cards: newest brief and Ready, the question waiting.
export function buildParts(world: World, t: Task): BuildParts {
  const briefCard = newest(cardsOf(world, t.id, BRIEF).filter((c) => c.state !== 'withdrawn'))
  const readyCard = newest(cardsOf(world, t.id, READY).filter((c) => c.state !== 'withdrawn'))
  const agreed = agreedBrief(world, t.id)
  // a fix once it is on is built as a change is, and stands ready on its own card
  const mend = mendOf(world, t.id)
  const stage: Stage = mend
    ? readyCard?.state === 'waiting'
      ? 'ready'
      : 'build'
    : turnedOn(world, t.id)
      ? 'on'
      : readyCard
        ? 'ready'
        : agreed
          ? 'build'
          : briefCard?.state === 'waiting'
            ? 'brief'
            : 'understand'
  const waiting =
    all<{ id: string }>(
      world.db,
      "SELECT id FROM cards WHERE turn_id LIKE ? AND state = 'waiting' ORDER BY created_at, rowid",
      `task:${t.id}:%`,
    )
      .flatMap((c) => world.cards.get(c.id) ?? [])
      .find((c) => c.call?.tool !== BRIEF && c.call?.tool !== READY) ?? null
  return {
    name:
      agreed?.name ??
      (briefCard?.call?.input as Brief | undefined)?.name ??
      // a change to a module that is there goes by that module's name from the start
      (t.place.module ? (world.shape.module(t.place.module)?.name ?? null) : null),
    words: wordsOf(t),
    stage,
    looked: lookedAt(world, t.id),
    asked: questionsOf(world, t.id)
      .filter((c) => c.answer !== null)
      .map((c) => ({ question: c.words, answer: c.answer ?? '' })),
    waiting,
    brief: briefCard ? { ...(briefCard.call?.input as Brief), card: briefCard } : null,
    ready: readyCard
      ? {
          ...(readyCard.call?.input as Ready),
          card: readyCard,
          turnOn: turnOnWords(world, t.id),
        }
      : null,
    made: madeIn(world, t.id),
    mend: mend?.wrong ?? null,
  }
}

// What a build has cost so far: every turn of its own thread, at the prices Claude Code says
// (Kenil, 2 Dec: "a cost metric somewhere in the build"); none while nothing is priced.
export function buildSpent(world: World, task: string): number | null {
  const r = all<{ usd: number | null }>(
    world.db,
    "SELECT sum(usd) AS usd FROM spend WHERE turn LIKE ? AND how = 'reported'",
    `task:${task}:%`,
  )[0]
  return r?.usd ?? null
}

// What its automations did when it was turned on: each run since the person's Turn it on, as
// that run said it (turn-on.ts runs each once at once). A workflow's run says its steps in its own
// words, so a step's run is no line of its own.
export function firstRuns(
  world: World,
  task: string,
  since: string | null,
): { name: string; ok: boolean; words: string }[] {
  if (!since) return []
  const ids = buildAutomations(world, task).map((a) => a.id)
  if (!ids.length) return []
  return all<{ name: string; state: string; words: string | null }>(
    world.db,
    `SELECT a.name, r.state, r.words FROM runs r JOIN automations a ON a.id = r.automation_id
     WHERE r.automation_id IN (${ids.map(() => '?').join(', ')}) AND r.started_at >= ?
       AND r.parent IS NULL
     ORDER BY r.started_at LIMIT 8`,
    ...ids,
    since,
  ).map((r) => ({ name: r.name, ok: r.state === 'ok', words: r.words ?? '' }))
}

// What the builder last said it was doing, in its own short line, while it works.
export function lastAlong(world: World, task: string): string | null {
  const l = world.lines({ turnPrefix: `task:${task}:`, kinds: ['along'], limit: 400 }).at(-1)
  return l?.words ?? null
}

// The modules a build made, while they are there.
export function madeIn(world: World, task: string): { id: string; name: string }[] {
  return all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'made' AND turn_id LIKE ? ORDER BY id",
    `task:${task}:%`,
  )
    .map((l) => (JSON.parse(l.data) as { module?: string }).module)
    .flatMap((id) => {
      const m = id ? world.shape.module(id) : undefined
      return m ? [{ id: m.id, name: m.name }] : []
    })
}

// A build deleted midway, once its builder is stopped: what waits on the person is withdrawn, the
// build and its steps go, and the journal says so, with what it made and whether that went too.
export function dropBuild(world: World, task: string, ctx: WriteCtx, gone: string[]): string {
  const t = world.tasks.get(task)
  const name = t ? wordsOf(t).split('\n')[0]?.slice(0, 80) : 'the build'
  for (const c of all<{ id: string }>(
    world.db,
    "SELECT id FROM cards WHERE turn_id LIKE ? AND state = 'waiting'",
    `task:${task}:%`,
  ))
    world.cards.withdraw(c.id, ctx.actor, 'The build was deleted.')
  if (t) world.tasks.remove([task], ctx)
  const words = `Deleted the build “${name}”${gone.length ? `, and what it made: ${gone.join(', ')}` : ''}.`
  world.line({
    actor: ctx.actor,
    kind: 'noted',
    words,
    data: { build: task, deleted: gone },
    user: ctx.user ?? null,
  })
  return words
}
