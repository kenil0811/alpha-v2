// What is kept in sync (Settings › Workflows, Kept in sync; Kenil, 12 Dec): each ready-made sync of a
// connection, and each module's workflow that only copies from one, that runs on a schedule (what is
// read only when asked, as the sites a person visits are, is not there), with how often, when it last
// copied, its switch and the table its rows are in. Turning one on or off here is the person's own
// act; agents do it on the person's words (engine/tools/sync.ts).

import { z } from 'zod'
import { type KeptSync, keep, syncsOf } from '../../connectors/keeping.ts'
import { shownAutomations, whenWords } from '../../modules/automations.ts'
import { tableNamed } from '../../modules/runs/rows.ts'
import { ownerOf } from '../../world/connections.ts'
import { Refused } from '../../world/kinds.ts'
import { peoplesContacts } from '../../world/shape/parts.ts'
import type { World } from '../../world/world.ts'
import type { SyncView } from '../connector-types.ts'
import type { Ctx } from '../ctx.ts'
import { fileOfWorkflow, workflowView } from '../workflow-view.ts'

const viewIn = (world: World, s: KeptSync): SyncView => ({
  id: `${s.connection}/${s.keeps}`,
  connection: s.connection,
  keeps: s.keeps,
  workflow: null,
  name: s.name,
  app: s.app,
  connector: s.connector,
  account: s.account,
  often: s.often,
  on: s.on,
  lastAt: s.lastAt,
  problem: s.problem,
  table: s.table && { ...s.table, sidebar: inSidebar(world, s.table.id) },
})

// Whether the rail lists a connection's table; the Network's people are not a table there.
function inSidebar(world: World, id: string): boolean | null {
  const t = world.shape.table(id)
  return !t || peoplesContacts(t) ? null : !t.hidden
}

export function registerSyncs(ctx: Ctx): void {
  const { app, world, engine, user, live, asPerson } = ctx
  const viewOf = (s: KeptSync) => viewIn(world, s)
  const service = () => {
    if (!engine.connectors) throw new Refused('Connections are not set up in this core.')
    return engine.connectors
  }

  app.get('/api/syncs', async (): Promise<SyncView[]> => {
    const ready = engine.connectors
      ? syncsOf(engine.connectors, world)
          .filter((s) => s.scheduled)
          .map(viewOf)
      : []
    const made = shownAutomations(world).flatMap((a): SyncView[] => {
      const m = a.module ? world.shape.module(a.module) : undefined
      const file = m ? fileOfWorkflow(world, a) : null
      const w = workflowView(world, a)
      if (!m || !file?.copies || !w.copies) return []
      const t = file.touches?.[0] ? tableNamed(world, a, file.touches[0]) : undefined
      return [
        {
          id: a.id,
          connection: null,
          keeps: null,
          workflow: a.id,
          name: a.name,
          app: engine.connectors?.find(file.copies)?.manifest.title ?? file.copies,
          connector: file.copies,
          account: m.name,
          often: whenWords(a.trigger),
          on: a.state === 'on',
          lastAt: w.shown?.at ?? null,
          problem: w.needs ? `Waits: ${w.needs}` : null,
          table: t
            ? { id: t.id, name: t.name, rows: world.records.count(t.id), sidebar: null }
            : null,
        },
      ]
    })
    return [...ready, ...made]
  })

  // what a table could be filled from, for its own page while nothing is (Calendar, Network)
  app.get('/api/tables/:id/syncs', async (req): Promise<SyncView[]> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return engine.connectors
      ? syncsOf(engine.connectors, world, { offered: true })
          .filter((s) => s.table?.id === id)
          .map(viewOf)
      : []
  })

  // and what could fill Network's people: a connection's own people, never who a mail names
  app.get('/api/kept/people/syncs', async (): Promise<SyncView[]> => {
    const service = engine.connectors
    if (!service) return []
    return syncsOf(service, world, { offered: true })
      .filter(
        (s) =>
          service.find(s.connector)?.tables.find((t) => t.name === s.keeps)?.people?.each ===
          'person',
      )
      .map(viewOf)
  })

  app.post('/api/syncs', async (req) => {
    const b = z
      .object({ connection: z.string(), keeps: z.string(), on: z.boolean() })
      .parse(req.body)
    const k = world.connections.get(b.connection)
    // a person's own connections, or anyone's for the owner, as connecting one is
    if (!k || (user.role !== 'owner' && ownerOf(k) !== user.id))
      throw new Refused('That connection is not there.')
    const s = keep(service(), world, b, asPerson)
    live()
    return viewOf(s)
  })
}
