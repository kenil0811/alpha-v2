// A journey's checks on connections: how many times a connector's call was made, a connection's
// state and who set it up, what the newest revert said, and the attempts its sandbox refused.
import { z } from 'zod'
import type { World } from '../world/world.ts'

type Saw = { check: string; ok: boolean; saw: string }

export const ConnectionChecks = [
  z.object({
    connector_calls: z.object({
      words: z.string(),
      count: z.number().optional(), // exactly: what must never happen twice, or at all
      at_least: z.number().optional(), // a read the model may repeat as it looks around
    }),
  }),
  // a connection's state, what it says, or who set it up
  z.object({
    connection: z.object({
      connector: z.string(),
      state: z.string().optional(),
      health: z.string().optional(),
      owner: z.string().optional(),
      left_out: z.number().optional(), // what its last read left out on the never-use list (N1)
      keeps: z.array(z.string()).optional(), // what of it is kept in Alpha, exactly (D22)
    }),
  }),
  // what the newest revert said, in part (a take-back outside Alpha)
  z.object({ reverted: z.string() }),
  // a connector's attempts the sandbox refused, listed under it
  z.object({
    refused: z.object({ connector: z.string(), host: z.string(), count: z.number() }),
  }),
] as const

type ConnectionCheck = z.infer<z.ZodUnion<typeof ConnectionChecks>>

export function connectionCheck(asked: object, world: World): Saw | null {
  const check = asked as ConnectionCheck
  if ('connector_calls' in check) {
    const { words, count, at_least } = check.connector_calls
    const n = world.lines({ kinds: ['connector_call'] }).filter((l) => l.words === words).length
    return {
      check: `“${words}” ${at_least !== undefined ? `at least ${at_least}` : count} time(s)`,
      ok: at_least !== undefined ? n >= at_least : n === count,
      saw: String(n),
    }
  }
  if ('connection' in check) {
    const c = check.connection
    const k = world.connections.list().find((x) => x.connector === c.connector)
    const saw = k
      ? `${k.state} | ${k.health ?? ''} | ${k.madeBy} | left out ${k.leftOut ?? 0} | keeps ${k.keeps?.join(', ') ?? 'all'}`
      : 'no connection'
    const ok =
      !!k &&
      (c.state === undefined || k.state === c.state) &&
      (c.health === undefined || new RegExp(c.health, 'i').test(k.health ?? '')) &&
      (c.owner === undefined || k.madeBy.startsWith(c.owner)) &&
      (c.left_out === undefined || (k.leftOut ?? 0) === c.left_out) &&
      (c.keeps === undefined || k.keeps?.join() === c.keeps.join())
    const said = [
      c.state && `is ${c.state}`,
      c.health && `says /${c.health}/`,
      c.owner && `was set up by ${c.owner}`,
      c.left_out !== undefined && `left out ${c.left_out} on the never-use list`,
      c.keeps && `keeps ${c.keeps.join(', ') || 'nothing'}`,
    ]
    return {
      check: `the ${c.connector} connection ${said.filter(Boolean).join(', ')}`,
      ok,
      saw,
    }
  }
  if ('reverted' in check) {
    const last = world.lines({ kinds: ['reverted', 'took_back'] }).at(-1)
    return {
      check: `the newest revert says /${check.reverted}/`,
      ok: !!last && new RegExp(check.reverted, 'i').test(last.words),
      saw: last?.words ?? 'no revert',
    }
  }
  if ('refused' in check) {
    const r = check.refused
    const n = world
      .lines({ kinds: ['reach_refused'] })
      .filter(
        (l) => l.data.connector === r.connector && String(l.data.host).startsWith(r.host),
      ).length
    return {
      check: `${r.connector} refused reaching ${r.host} ${r.count} time(s)`,
      ok: n === r.count,
      saw: String(n),
    }
  }
  return null
}
