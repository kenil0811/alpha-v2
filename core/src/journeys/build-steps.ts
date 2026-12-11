// A journey's build on New module, as the person makes one (the Module builder redesign, step 0):
// files brought in with Import, the words sent as Send gives them to the Module builder, as a task
// whose work then runs in its own thread, and the builder's cards answered one at a time as they
// come, through the window's routes. A card takes the first of the step's answers whose pattern
// fits a line of its words, its detail or its answers, and otherwise the answer it recommends (its
// first when it recommends none), as a person who takes the builder's advice would. With no words, the newest
// build goes on: a later step answers what the earlier one left waiting.
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { z } from 'zod'
import type { buildServer } from '../api/server.ts'
import type { Engine } from '../engine/engine.ts'
import { ASKED, type Card } from '../world/cards.ts'
import { all } from '../world/db.ts'
import type { Task } from '../world/tasks/index.ts'
import type { User, World } from '../world/world.ts'
import { AS_WINDOW } from './headers.ts'
import { turnEnds } from './plugin-steps.ts'

// what New module puts before the person's words in the task's title (window/src/NewModule.tsx)
export const BUILD = 'Build a module: '

export const Build = z.object({
  words: z.string().optional(), // as typed on New module; {site} said as the made-up site
  module: z.string().optional(), // a change to this module, as its menu's Change this module sends
  files: z.string().optional(), // a folder of the repository, each file in it brought in with Import
  // asked: the builder's own question about the work, whatever it asks (never its brief or Ready)
  answers: z
    .array(
      z.object({
        card: z.string().default(''),
        asked: z.boolean().optional(),
        choice: z.string(),
        times: z.number().optional(),
      }),
    )
    .default([]),
  until: z.string().optional(), // the step ends at the first card that fits, left waiting
  // cards answered before the step gives up: a build that never settles fails the journey rather
  // than running on (the runner's own bound, never the person's)
  at_most: z.number().default(40),
})

type App = ReturnType<typeof buildServer>

export interface BuildHere {
  world: World
  user: User
  engine: Engine
  app: () => App
  limit: number // how long one answer's turn may take, as a step may
  site: string | null
  base: string // where the journey's paths start
}

// The newest build: the newest task New module made.
export const newestBuild = (world: World): Task | undefined =>
  world.tasks
    .list()
    .filter((t) => t.title.startsWith(BUILD))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

// The cards of a build, oldest first: those raised in its task's own thread.
export const cardsOf = (world: World, task: string): Card[] =>
  all<{ id: string }>(
    world.db,
    'SELECT id FROM cards WHERE turn_id LIKE ? ORDER BY created_at, rowid',
    `task:${task}:%`,
  ).flatMap((c) => world.cards.get(c.id) ?? [])

// The chat's reply to what was said: never a task's own thread, which a build runs in.
export const chatReply = (world: World, user: string): string =>
  world
    .lines({ user, kinds: ['replied'] })
    .filter((l) => !l.turn?.startsWith('task:'))
    .at(-1)?.words ?? ''

// What a card says, its answers among it, as its pattern is matched.
export const cardText = (c: Card) => [c.words, c.detail ?? '', ...c.options].join('\n')

const MIME: Record<string, string> = {
  '.csv': 'text/csv',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
}

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

// What the builder last said in the build's thread, for the report.
const lastSaid = (h: BuildHere, task: string) => {
  const w = h.world.lines({ turnPrefix: `task:${task}:`, kinds: ['replied'], limit: 400 }).at(-1)
  return w ? `. The builder said: ${w.words.replace(/\s+/g, ' ').slice(0, 900)}` : ''
}

export async function build(
  step: z.infer<typeof Build>,
  h: BuildHere,
): Promise<{ ok: boolean; what: string }> {
  const said: string[] = []
  let task: Task | undefined
  if (step.words !== undefined) {
    const brought: string[] = []
    for (const name of step.files ? readdirSync(join(h.base, step.files)).sort() : []) {
      const res = await h.app().inject({
        method: 'POST',
        url: '/api/files',
        headers: {
          ...AS_WINDOW,
          'x-file-name': encodeURIComponent(name),
          'content-type': MIME[extname(name)] ?? 'application/octet-stream',
        },
        payload: readFileSync(join(h.base, step.files as string, name)),
      })
      const kept = res.json() as { hash: string; name: string }
      if (res.statusCode >= 400) return { ok: false, what: `**${name} did not go in.**` }
      brought.push(`${kept.name}, id ${kept.hash}`)
    }
    // the words as New module sends them (askFor), to the builder it names
    const words = `${h.site ? step.words.replaceAll('{site}', h.site) : step.words}`.trim()
    const notes = brought.length
      ? `${words}\n\nFiles I brought in (open each by its id): ${brought.join('; ')}`
      : words
    const builder = (
      await h.app().inject({ url: '/api/agents/builder', headers: AS_WINDOW })
    ).json().id as string | null
    if (!builder) return { ok: false, what: '**There is no Module builder to build with.**' }
    const change = step.module ? h.world.shape.module(step.module) : undefined
    if (step.module && !change) return { ok: false, what: `**There is no module ${step.module}.**` }
    const made = await h.app().inject({
      method: 'POST',
      url: '/api/tasks',
      headers: AS_WINDOW,
      payload: {
        title: `${BUILD}${change ? `Change ${change.name}: ` : ''}${notes.split('\n')[0]?.slice(0, 60) ?? ''}`,
        notes: change ? `Change the module ${change.name}: ${notes}` : notes,
        owner: { kind: 'alpha', id: builder },
        ...(change ? { on: { module: change.id } } : {}),
      },
    })
    if (made.statusCode >= 400)
      return { ok: false, what: `**New module did not start a build: ${made.body.slice(0, 200)}**` }
    task = h.world.tasks.get((made.json() as { id: string }).id)
    said.push(`Sent “${words}”${brought.length ? ` with ${brought.length} file(s)` : ''}`)
    // the builder's turn begins
    for (let w = 0; w < 50 && !h.engine.working(h.user); w++) await pause(200)
  } else task = newestBuild(h.world)
  if (!task) return { ok: false, what: '**No build was there to go on with.**' }
  const used = new Map<number, number>()
  for (let n = 0; n < step.at_most; n++) {
    for (let w = 0; w < h.limit / 200 && h.engine.working(h.user); w++) await pause(200)
    const card = cardsOf(h.world, task.id).find((c) => c.state === 'waiting')
    if (!card)
      return { ok: true, what: `${said.join('; ')}; answered ${n} card(s)${lastSaid(h, task.id)}` }
    const text = cardText(card)
    const shown = card.words.length > 90 ? `${card.words.slice(0, 89)}…` : card.words
    if (step.until && new RegExp(step.until, 'im').test(text)) {
      said.push(`stopped at “${shown}”, left waiting`)
      return { ok: true, what: `${said.join('; ')}${lastSaid(h, task.id)}` }
    }
    const asked = card.kind === 'question' && (!card.call || card.call.tool === ASKED)
    const at = step.answers.findIndex(
      (a, i) =>
        (a.asked ? asked : new RegExp(a.card, 'im').test(text)) &&
        (a.times ?? Infinity) > (used.get(i) ?? 0),
    )
    if (at >= 0) used.set(at, (used.get(at) ?? 0) + 1)
    const choice =
      step.answers[at]?.choice ?? card.recommends ?? card.options[0] ?? 'Whatever you recommend.'
    const done = turnEnds(h)
    h.engine.answer(h.user, card.id, choice, false)
    said.push(`“${shown}”: ${choice}`)
    if (!(await done))
      return { ok: false, what: `${said.join('; ')}; **the turn did not finish.**` }
  }
  return {
    ok: false,
    what: `${said.join('; ')}; **the builder was still asking after ${step.at_most} cards.**`,
  }
}
