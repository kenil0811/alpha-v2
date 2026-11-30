// A table's column deleted from its header's menu, by the person: out of the table, its values kept
// under it, so Bring back in Logs puts it back (world/shape/removal.ts, deleteField).
import { z } from 'zod'
import { syncTabNeeds } from '../../world/tabs/needs.ts'
import type { Ctx } from '../ctx.ts'

export function registerFields(ctx: Ctx): void {
  const { app, world, user, live } = ctx
  app.post('/api/tables/:id/fields/:field/delete', async (req) => {
    const { id, field } = z.object({ id: z.string(), field: z.string() }).parse(req.params)
    const t = world.shape.deleteField(id, field, {
      actor: { kind: 'person', id: user.id },
      user: user.id,
    })
    syncTabNeeds(world) // a tab that relied on it says so, and Home has its card
    live()
    return { table: t.id }
  })
}
