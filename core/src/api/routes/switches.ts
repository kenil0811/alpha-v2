// What the person says of a row that is none of its values: a source's switch (the workflows design,
// call 5), the workflows that read the table row by row passing a row switched off by; and a value
// that looked wrong as it came in, said to be right (rules D23).
import { z } from 'zod'
import { lastReads, readersOf, switchedOff, switchRow } from '../../modules/runs/switches.ts'
import { settle } from '../../world/doubts.ts'
import { Refused } from '../../world/kinds.ts'
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { RowSwitches } from '../row-types.ts'

// A table's switches, for its view: none when no workflow reads it row by row; with what each row
// gave when it was last read.
export function switchesOf(world: World, t: Table): { switches?: RowSwitches } {
  const by = readersOf(world, t)
  return by.length
    ? { switches: { by, off: switchedOff(world, t.id), reads: lastReads(world, t) } }
    : {}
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
  // It is right: the value stands, is never doubted there again, and its row goes on
  app.post('/api/rows/:row/right', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { field } = z.object({ field: z.string() }).parse(req.body)
    const got = world.records.get(row)
    const f = got?.table.fields.find((x) => x.name === field || x.slug === field)
    if (!got || !f) throw new Refused('That row is not there.')
    const name = world.rowName(got.table, got.record.values) || 'a row'
    settle(
      world.db,
      { row, field: f, table: got.table, name },
      { actor: { kind: 'person', id: user.id }, user: user.id },
    )
    engine.events.emit('event', { type: 'lines', user: user.id })
    return { ok: true }
  })
}
