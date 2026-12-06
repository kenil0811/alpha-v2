// A source's switch on its row (the workflows design, call 5): the workflows that read the table
// row by row pass a row switched off by; the person switches it from the row's menu.
import { z } from 'zod'
import { readersOf, switchedOff, switchRow } from '../../modules/runs/switches.ts'
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'

// A table's switches, for its view: none when no workflow reads it row by row.
export function switchesOf(world: World, t: Table): { switches?: { by: string[]; off: string[] } } {
  const by = readersOf(world, t)
  return by.length ? { switches: { by, off: switchedOff(world, t.id) } } : {}
}

export function registerSwitches(ctx: Ctx): void {
  const { app, world, engine, user } = ctx
  app.post('/api/rows/:row/switch', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { on } = z.object({ on: z.boolean() }).parse(req.body)
    switchRow(world, row, on, user.id)
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { ok: true }
  })
}
