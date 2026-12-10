// A row's discussion (A8): its lines, a line said, changed or removed. Anyone signed in may say,
// change or remove any line (Kenil's call 4); each is journaled as theirs, and Revert in Logs puts
// it back. A list's Discussion column reads how many lines each row has and who spoke last.
import { z } from 'zod'
import type { Say } from '../../world/discussion.ts'
import { Refused } from '../../world/kinds.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { SayView } from '../types.ts'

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

  app.get('/api/rows/:row/discussion', async (req): Promise<SayView[]> => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    if (!world.records.get(row)) throw new Refused('That row is not there any more.', 'gone')
    return world.discussion.list(row).map((s) => sayView(world, s))
  })
  app.post('/api/rows/:row/discussion', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { words } = Words.parse(req.body)
    const s = world.discussion.say(row, words, person)
    live()
    return sayView(world, s)
  })
  app.post('/api/says/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { words } = Words.parse(req.body)
    const s = world.discussion.change(id, words, person)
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
