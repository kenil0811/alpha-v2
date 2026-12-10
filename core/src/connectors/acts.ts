// One of a connector's writes or sends through one connection, for a module's script whose kit
// names the connector (the kit API's connections.act, core plan A1), as the person the run is for.
// The gate is the script API's (modules/runs/acts.ts): what reaches here was allowed. What it did
// comes back with how it is undone, so the run's line in Logs lets Revert take it back where the
// connector can. A sign-in found gone says so on the connection, as a read does.
import { Problem } from '@alpha/connector-sdk'
import { z } from 'zod'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'
import { onlyItsPerson } from './computers.ts'
import { mcpName } from './names.ts'
import type { ConnectorService } from './service.ts'
import { undoOf } from './takeback.ts'

export interface ToolSays {
  connector: string
  title: string
  effect: string
  words: string
  preview: { words: string; detail: string | null } | null
  final: boolean
}

// What a tool through a connection is, before it runs: its effect, what a card shows, its step's
// words, and whether it can be taken back.
export async function saysThrough(
  service: ConnectorService,
  world: World,
  id: string,
  tool: string,
  input: Record<string, unknown>,
): Promise<ToolSays | null> {
  const conn = world.connections.get(id)
  if (!conn) return null
  const c = service.connector(conn.connector)
  if (!c.tools[tool]) return null
  const says = await service.says(mcpName(c.manifest.name, tool), input)
  if (!says) return null
  return {
    connector: c.manifest.name,
    title: c.manifest.title,
    effect: says.effect ?? 'outward',
    words: says.words ?? `Reached ${c.manifest.title}`,
    preview: says.preview
      ? { words: says.preview.words, detail: says.preview.detail ?? null }
      : null,
    final: !says.undo || says.undo.kind === 'final',
  }
}

export async function actThrough(
  service: ConnectorService,
  world: World,
  id: string,
  tool: string,
  input: Record<string, unknown>,
  asker: string | null = null,
): Promise<{
  result: unknown
  undo: { kind: string; words: string | null } | null
}> {
  const conn = world.connections.get(id)
  if (!conn) throw new Refused('That connection is not there.')
  onlyItsPerson(world, conn, asker)
  if (conn.state === 'paused') throw new Refused(`${conn.account}'s connection is paused.`)
  const c = service.connector(conn.connector)
  const spec = c.tools[tool]
  if (!spec) throw new Refused(`${c.manifest.title} has no ${tool}.`)
  const given = z.object(spec.input).safeParse(input)
  if (!given.success)
    throw new Refused(`${c.manifest.title}'s ${tool} was given ${z.prettifyError(given.error)}`)
  const name = mcpName(c.manifest.name, tool)
  const effect = (await service.says(name, input))?.effect ?? 'outward'
  try {
    const result = await spec.run(service.call(c, conn, effect), given.data as never)
    const undo = await undoOf(service, name, input, result)
    return { result, undo: undo ? { kind: undo.kind, words: undo.words } : null }
  } catch (err) {
    if (err instanceof Problem && ['sign_in', 'waiting'].includes(err.kind)) service.failed(id, err)
    throw err
  }
}
