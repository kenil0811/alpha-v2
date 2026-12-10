// What reaches a member (A8, calls 12 to 16 of 10 Dec): the lines under For you on their Home,
// each seen once they open it, and the @ list: this Alpha's members first, then its agents, then
// the rows of any module, then contacts outside the firm, each marked.
import { z } from 'zod'
import { all } from '../../world/db.ts'
import { quote } from '../../world/ddl.ts'
import { membersOf, personOfMember } from '../../world/members.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { ForYouView, MentionView } from '../for-you-types.ts'
import { listed } from '../views.ts'

export function forYouView(world: World, user: string): ForYouView {
  return {
    waiting: world.forYou.waiting(user),
    lines: world.forYou.list(user).map((l) => {
      const got = l.record ? world.records.get(l.record) : undefined
      const kind = l.by.kind
      const by =
        kind === 'person' || kind === 'alpha' || kind === 'automation'
          ? world.sayerName({ kind, id: l.by.id })
          : 'Alpha'
      return {
        id: l.id,
        kind: l.kind,
        by,
        words: l.words,
        at: l.at,
        seen: !!l.seen,
        row: got
          ? {
              id: got.record.id,
              name: world.rowName(got.table, got.record.values) || 'a row',
              table: got.table.name,
            }
          : null,
        task: l.task,
      }
    }),
  }
}

// a name whose own words, one of them, start with what is typed
const near = (words: string) => (name: string) =>
  name
    .toLowerCase()
    .split(/[\s@._-]+/)
    .some((w) => w.startsWith(words.toLowerCase()))

export function mentionsFor(world: World, words: string): MentionView[] {
  const fits = near(words)
  const members = membersOf(world)
    .filter((u) => fits(u.name))
    .flatMap((u): MentionView[] => {
      const p = personOfMember(world, u.id)
      return p ? [{ label: u.name, hint: 'Member', link: `person:${p}`, kind: 'member' }] : []
    })
  const taken = new Set(members.map((m) => m.link))
  const agents = world.agents
    .list()
    .filter((a) => fits(a.name))
    .map(
      (a): MentionView => ({ label: a.name, hint: 'Agent', link: `agent:${a.id}`, kind: 'agent' }),
    )
  // rows by the start of a word of their name as it is typed, setup's rows left out
  const byName = world.shape.tables().flatMap((tb) => {
    const f = tb.fields.find((x) => x.kind === 'text')
    if (!f || !listed(tb) || tb.setup) return []
    return all<{ id: string }>(
      world.db,
      `SELECT id FROM ${quote(tb.slug)} WHERE ${quote(f.slug)} LIKE ? OR ${quote(f.slug)} LIKE ? LIMIT 3`,
      `${words}%`,
      `% ${words}%`,
    ).map((r) => r.id)
  })
  const rows = [...new Set(byName)].flatMap((id): MentionView[] => {
    const rec = world.records.get(id)
    if (!rec || !listed(rec.table)) return []
    return [
      {
        label: world.rowName(rec.table, rec.record.values) || 'A row',
        hint: rec.table.name,
        link: `row:${id}`,
        kind: 'row',
      },
    ]
  })
  const contacts = world.people
    .list('person', words)
    .filter((p) => fits(p.name) && !taken.has(`person:${p.id}`))
    .slice(0, 4)
    .map(
      (p): MentionView => ({
        label: p.name,
        hint: p.companies[0] ?? 'Contact',
        link: `person:${p.id}`,
        kind: 'contact',
      }),
    )
  return [...members, ...agents, ...rows.slice(0, 6), ...contacts].slice(0, 10)
}

export function registerForYou(ctx: Ctx): void {
  const { app, world, engine, user } = ctx
  app.get('/api/for-you', async (): Promise<ForYouView> => forYouView(world, user.id))
  app.post('/api/for-you/seen', async (req) => {
    const { id } = z.object({ id: z.string().optional() }).parse(req.body ?? {})
    const n = world.forYou.seen(user.id, id ? { id } : {})
    if (n) engine.events.emit('event', { type: 'lines', user: user.id })
    return { seen: n }
  })
  app.get('/api/mentions', async (req): Promise<MentionView[]> => {
    const { words } = z.object({ words: z.string().trim().min(1) }).parse(req.query)
    return mentionsFor(world, words)
  })
}
