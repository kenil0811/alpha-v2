// A row's discussion (A8): its lines, a line said, changed or removed. Anyone signed in may say,
// change or remove any line (Kenil's call 4); each is journaled as theirs, and Revert in Logs puts
// it back. A list's Discussion column reads how many lines each row has and who spoke last.
import { z } from 'zod'
import type { Say } from '../../world/discussion.ts'
import { plainWords } from '../../world/for-you.ts'
import { Refused } from '../../world/kinds.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { SayView } from '../types.ts'

// The agents tagged in words: each [@Name](agent:…) once.
const agentsIn = (words: string | null): string[] =>
  words ? [...new Set([...words.matchAll(/\]\(agent:([\w-]+)\)/g)].map((m) => m[1] as string))] : []

export const sayView = (world: World, s: Say): SayView => ({
  id: s.id,
  by: { ...s.by, name: world.sayerName(s.by) },
  words: s.words,
  at: s.at,
  changed:
    s.changedAt && s.changedBy
      ? { at: s.changedAt, by: world.sayerName({ kind: 'person', id: s.changedBy }) }
      : null,
})

// How many lines each of a table's rows has and who spoke last, for its Discussion column.
export function discussionOf(
  world: World,
  rows: { id: string }[],
): { discussion?: Record<string, { count: number; last: string; at: string; words: string }> } {
  const s = world.discussion.summary(rows.map((r) => r.id))
  if (!s.size) return {}
  return {
    discussion: Object.fromEntries(
      [...s].map(([id, d]) => [
        id,
        { count: d.count, last: world.sayerName(d.last), at: d.at, words: d.words.slice(0, 200) },
      ]),
    ),
  }
}

export function registerDiscussion(ctx: Ctx): void {
  const { app, world, engine, user } = ctx
  const person = { actor: { kind: 'person' as const, id: user.id }, user: user.id }
  const live = () => engine.events.emit('event', { type: 'lines', user: user.id })
  const Words = z.object({ words: z.string().max(20_000) })

  // An agent a member tags wakes on that row (call 15 of 10 Dec): a task of its own, to read the row
  // and its discussion and answer there in a line of its own; anything it would change still asks.
  // Only a person's line wakes one, so agents never wake each other.
  const wake = (s: Say, was: string | null) => {
    const before = new Set(agentsIn(was))
    const got = world.records.get(s.record)
    if (!got) return
    const name = world.rowName(got.table, got.record.values) || 'a row'
    for (const id of agentsIn(s.words)) {
      if (before.has(id) || !world.agents.get(id)) continue
      const t = world.tasks.add(
        {
          title: `Answer ${user.name} on ${name}`,
          notes: `${user.name} tagged you in the discussion on ${name} (${got.table.name}): “${plainWords(s.words)}”. Read the row and its discussion (the view row_discussion), then answer there in a line of your own with your say tool, short. Change nothing they did not ask for.`,
          owner: { kind: 'alpha', id },
          on: { table: got.table.id, row: s.record },
        },
        person,
      )
      engine.tasks.give(user, t.id)
    }
  }

  app.get('/api/rows/:row/discussion', async (req): Promise<SayView[]> => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    if (!world.records.get(row)) throw new Refused('That row is not there any more.', 'gone')
    // the row opened: what reached this member about it is seen (A8)
    if (!ctx.visiting() && world.forYou.seen(user.id, { record: row })) live()
    return world.discussion.list(row).map((s) => sayView(world, s))
  })
  app.post('/api/rows/:row/discussion', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { words } = Words.parse(req.body)
    const s = world.discussion.say(row, words, person)
    wake(s, null)
    live()
    return sayView(world, s)
  })
  app.post('/api/says/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { words } = Words.parse(req.body)
    const was = world.discussion.get(id)?.words ?? null
    const s = world.discussion.change(id, words, person)
    wake(s, was)
    live()
    return sayView(world, s)
  })
  app.post('/api/says/:id/back', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const s = world.discussion.back(id, person)
    live()
    return sayView(world, s)
  })
  app.post('/api/says/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.discussion.remove(id, person)
    live()
    return { ok: true }
  })
}
