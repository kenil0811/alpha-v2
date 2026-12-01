// What Alpha remembers, as a person sees and changes it (memory step 1): the Memory page in
// Settings, an agent's slice on its page. A person sees the firm's memories and their own, never
// another person's; what they write or change is theirs, and no agent changes it. Step 2: what
// nothing reads any more, replaced or ended, and a memory's last day (until). Each change a person
// makes is a line every agent hears on its next turn, so none says it has a memory that is gone.
import { z } from 'zod'
import { rowName } from '../../engine/memory-words.ts'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import type { Memory } from '../../world/agents/memory.ts'
import { Refused } from '../../world/kinds.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { MemoriesView, MemoryView } from '../types.ts'

const agentName = (world: World, id: string) =>
  id === CHIEF ? CHIEF_CARD.name : (world.agents.get(id)?.name ?? null)

const rowOf = (world: World, id: string) => {
  const name = rowName(world, id)
  return name ? { id, name } : null
}

// `me`: the person looking, whose own writing reads as "you"
export function memoryView(world: World, m: Memory, me: string): MemoryView {
  return {
    id: m.id,
    text: m.text,
    essential: m.essential,
    yours: m.origin === 'person',
    firm: m.user === null,
    at: m.updatedAt,
    learnedBy: m.learnedBy ? agentName(world, m.learnedBy) : null,
    writtenBy:
      m.origin !== 'person'
        ? null
        : m.saidBy === me
          ? 'you'
          : (world.user(m.saidBy ?? '')?.name ?? null),
    onlyFor: m.onlyAgent ? agentName(world, m.onlyAgent) : null,
    row: m.row ? rowOf(world, m.row) : null,
    until: m.until,
    replacedBy: m.replacedBy ? (world.memories.get(m.replacedBy)?.text ?? null) : null,
    replacedAt: m.replacedAt,
  }
}

const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

export function registerMemories(ctx: Ctx): void {
  const { app, world, user, live } = ctx
  const tell = (m: Memory, words: string) => world.memories.told(user.id, m, words)

  // The Memory page: the firm's and this person's, each newest first.
  app.get('/api/memories', async (): Promise<MemoriesView> => {
    const seen = world.memories
      .seen(user.id)
      .map((m) => ({ m, view: memoryView(world, m, user.id) }))
    const past = world.memories.past(user.id)
    return {
      firm: seen.filter((x) => x.m.user === null).map((x) => x.view),
      yours: seen.filter((x) => x.m.user !== null).map((x) => x.view),
      replaced: past.replaced.map((m) => memoryView(world, m, user.id)),
      ended: past.ended.map((m) => memoryView(world, m, user.id)),
    }
  })

  // One the person writes: theirs to keep, the firm's or their own.
  app.post('/api/memories', async (req) => {
    const b = z
      .object({ text: z.string().trim().min(1), firm: z.boolean().default(false) })
      .parse(req.body)
    const m = world.memories.save({
      user: b.firm ? null : user.id,
      text: b.text,
      essential: false,
      origin: 'person',
      learnedBy: null,
      saidBy: user.id,
      turn: null,
    })
    tell(m, `${user.name} added to memory${m.user ? ' for themself' : ''}: ${m.text}`)
    live()
    return { id: m.id }
  })

  app.post('/api/memories/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const b = z
      .object({
        text: z.string().trim().min(1).optional(),
        essential: z.boolean().optional(),
        firm: z.boolean().optional(),
        until: z.string().nullable().optional(), // a day, or null to take it off
      })
      .parse(req.body)
    const was = world.memories.of(id, user.id)
    const m = world.memories.edit(id, user.id, {
      ...(b.text !== undefined ? { text: b.text } : {}),
      ...(b.essential !== undefined ? { essential: b.essential } : {}),
      ...(b.firm !== undefined ? { firm: b.firm } : {}),
      ...(b.until !== undefined ? { until: b.until } : {}),
    })
    // one line for the change, with the memory as it was, so Revert in Logs puts it back; told to
    // whoever could read it before (a memory made private) or can now
    const said = [
      m.text !== was.text ? `“${was.text}” is now “${m.text}”` : '',
      m.user !== was.user ? (m.user ? 'made private' : 'applied for everyone') : '',
      m.until !== was.until
        ? m.until
          ? `its expiry date is ${day(m.until)}`
          : 'its expiry date is cleared'
        : '',
    ].filter(Boolean)
    if (said.length)
      tell(
        m.user === null ? m : was,
        `${user.name} changed a memory${m.text === was.text ? ` (${m.text})` : ''}: ${said.join('; ')}`,
      )
    live()
    return { ok: true }
  })

  app.post('/api/memories/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const m = world.memories.forget(id, { user: user.id })
    tell(m, `${user.name} deleted from memory: ${m.text}`)
    live()
    return { ok: true }
  })
  // A row's memories, on its page (memory step 4): what this person may see about it; + adds one,
  // the firm's.
  app.get('/api/rows/:id/memories', async (req): Promise<MemoryView[]> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return world.memories
      .onRow(id, { agent: CHIEF, user: user.id })
      .map((m) => memoryView(world, m, user.id))
  })
  app.post('/api/rows/:id/memories', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { text } = z.object({ text: z.string().trim().min(1) }).parse(req.body)
    const name = rowName(world, id)
    if (!name) throw new Refused('That row is not there.')
    const m = world.memories.save({
      user: null,
      text,
      essential: false,
      origin: 'person',
      learnedBy: null,
      saidBy: user.id,
      turn: null,
      row: id,
    })
    tell(m, `${user.name} added to memory, about ${name}: ${m.text}`)
    live()
    return { id: m.id }
  })

  // Undo of that delete, from the notice at the window's foot
  app.post('/api/memories/:id/back', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const m = world.memories.back(id, user.id)
    tell(m, `Back in memory: ${m.text}`)
    live()
    return { ok: true }
  })
}
