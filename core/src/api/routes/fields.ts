// A table's column added from a header, and deleted from its menu, by the person: out of the table, its values kept
// under it, so Bring back in Logs puts it back (world/shape/removal.ts, deleteField).
import { z } from 'zod'
import { FIELD_KINDS } from '../../world/kinds.ts'
import { syncTabNeeds } from '../../world/tabs/needs.ts'
import type { Ctx } from '../ctx.ts'

// A field the person adds from a header: its name and kind, with what the kind needs.
export const addFieldBody = z.object({
  name: z.string().trim().min(1),
  kind: z.enum(FIELD_KINDS),
  choices: z.array(z.string().trim().min(1)).optional(),
  relatesTo: z.string().optional(),
  many: z.boolean().optional(), // a choice holding several: tags
})
export const fieldInput = (f: z.infer<typeof addFieldBody>) => ({
  name: f.name,
  kind: f.kind,
  ...(f.choices ? { choices: f.choices } : {}),
  ...(f.relatesTo ? { relatesTo: f.relatesTo } : {}),
  ...(f.many ? { many: true } : {}),
})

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
