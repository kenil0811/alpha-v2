// What a module starts keeping (Kenil, 12 Dec; rules D22): a module that reads a table a connection
// fills (Mail, Events) works only while that is kept in Alpha, so its Turn it on, or its install,
// starts the ready-made syncs it needs and that are off. Ready names them before the person says yes.
import { type KeptSync, keep, syncsOf } from '../connectors/keeping.ts'
import type { ConnectorService } from '../connectors/service.ts'
import type { Module, WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { usesOf } from './runs/walls.ts'

// How long a Turn it on waits for the first copy, so its first run has rows to work on; a longer
// one (LinkedIn's) goes on by itself.
const FIRST_COPY_MS = 120_000

type Use = { kit?: string | undefined; module?: string | undefined; tables: string[] }

// The syncs that are off and fill a table these uses name.
export function wouldStart(
  service: ConnectorService | null | undefined,
  world: World,
  uses: Use[],
): KeptSync[] {
  if (!service) return []
  const tables = new Set(
    uses.flatMap((u) => {
      const name = u.module ?? u.kit
      const m = name ? (world.shape.ownModule(name) ?? world.shape.module(name)) : undefined
      return m ? u.tables.flatMap((t) => world.shape.ownTable(m.id, t)?.id ?? []) : []
    }),
  )
  return syncsOf(service, world, { offered: true }).filter(
    (s) => !s.on && s.state !== 'paused' && s.table && tables.has(s.table.id),
  )
}

export const keepsWords = (s: KeptSync) =>
  `${s.name} from ${s.app} (${s.account}), ${s.often.toLowerCase()}`

// Started on the person's yes for the module, the first copies waited for a little. What was
// started, in words, or nothing.
export async function startKeeping(
  service: ConnectorService | null | undefined,
  world: World,
  module: Module,
  ctx: WriteCtx,
): Promise<string> {
  const starts = service ? wouldStart(service, world, usesOf(module.dir)) : []
  if (!service || !starts.length) return ''
  for (const s of starts)
    keep(service, world, { connection: s.connection, keeps: s.keeps, on: true }, ctx)
  const copies = Promise.all(
    [...new Set(starts.map((s) => s.connection))].map((c) => service.sync(c)),
  )
  await Promise.race([copies, new Promise((r) => setTimeout(r, FIRST_COPY_MS).unref())]).catch(
    () => undefined,
  )
  return `Now kept in Alpha for it: ${starts.map(keepsWords).join('; ')}. Settings › Workflows lists it under Kept in sync.`
}
