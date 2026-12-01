// What Alpha remembers, as a person sees and changes it (memory step 1): the Memory page in
// Settings, an agent's slice on its page. A person sees the firm's memories and their own, never
// another person's; what they write or change is theirs, and no agent changes it.
import { z } from 'zod'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import type { Memory } from '../../world/agents/memory.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { MemoriesView, MemoryView } from '../types.ts'

const agentName = (world: World, id: string) =>
  id === CHIEF ? CHIEF_CARD.name : (world.agents.get(id)?.name ?? null)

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
  }
}

export function registerMemories(ctx: Ctx): void {
  const { app, world, user, live } = ctx

  // The Memory page: the firm's and this person's, each newest first.
  app.get('/api/memories', async (): Promise<MemoriesView> => {
    const seen = world.memories
      .seen(user.id)
      .map((m) => ({ m, view: memoryView(world, m, user.id) }))
    return {
      firm: seen.filter((x) => x.m.user === null).map((x) => x.view),
      yours: seen.filter((x) => x.m.user !== null).map((x) => x.view),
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
      })
      .parse(req.body)
    world.memories.edit(id, user.id, {
      ...(b.text !== undefined ? { text: b.text } : {}),
      ...(b.essential !== undefined ? { essential: b.essential } : {}),
      ...(b.firm !== undefined ? { firm: b.firm } : {}),
    })
    live()
    return { ok: true }
  })

  app.post('/api/memories/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.memories.forget(id, { user: user.id })
    live()
    return { ok: true }
  })
  // Undo of that delete, from the notice at the window's foot
  app.post('/api/memories/:id/back', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.memories.back(id, user.id)
    live()
    return { ok: true }
  })
}
