// What of a connection is kept in Alpha (Kenil, 12 Dec): connecting an app lets Alpha reach it, and
// copies nothing. Each table a connector can fill is a ready-made sync, off until someone asks: the
// person in their own words to an agent, a module at its Turn it on, or Set up Alpha. The ones on
// are listed in Settings › Workflows, Kept in sync, each with the table its rows are in. A connector
// that can only be copied (a folder, the sites a person visits) is switched on to be copied, so it
// is kept from its connecting; a connection made before this keeps what it kept.
import type { Connector } from '@alpha/connector-sdk'
import type { Connection } from '../world/connections.ts'
import { all } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Table, WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { tableOf } from './places.ts'
import type { ConnectorService } from './service.ts'

export const FILES = 'Files' // what a folder keeps: its files, in no table of its own

// What a connector can keep, by its own names for it: its tables, or a folder's files.
export const offersOf = (c: Connector): string[] =>
  !c.sync ? [] : c.tables.length ? c.tables.map((t) => t.name) : [FILES]

// What a new connection keeps from the start: nothing, unless copying is all the connector does.
export const fromTheStart = (c: Connector): string[] =>
  Object.keys(c.tools).length ? [] : offersOf(c)

// What this connection keeps now. One made before there was a choice keeps everything, as it did.
export const keptOf = (c: Connector, conn: Pick<Connection, 'keeps'>): string[] =>
  offersOf(c).filter((t) => !conn.keeps || conn.keeps.includes(t))

// A connection added, or connected again, with what it keeps from the start: a new one's is set
// once; one that was there keeps what it kept.
export function addKeeping(
  world: World,
  c: Connector,
  account: string,
  secretRef: string | null,
  by: { user: string; keepAll?: boolean },
): Connection {
  const name = c.manifest.name
  const there = !!world.connections.find(name, account)
  const conn = world.connections.add(name, account, secretRef, c.manifest.title, {
    actor: { kind: 'person', id: by.user },
    user: by.user,
  })
  if (!there) world.connections.keep(conn.id, by.keepAll ? offersOf(c) : fromTheStart(c))
  return world.connections.get(conn.id) as Connection
}

// How a person reads a connector's name for what it keeps.
const CALLED: Record<string, string> = { Events: 'Calendar' }
export const called = (name: string) => CALLED[name] ?? name

export const oftenWords = (minutes: number | undefined): string =>
  !minutes
    ? 'When asked'
    : minutes >= 24 * 60
      ? 'Once a day'
      : minutes === 60
        ? 'Every hour'
        : minutes > 60
          ? `Every ${Math.round(minutes / 60)} hours`
          : minutes === 1
            ? 'Every minute'
            : `Every ${minutes} minutes`

export interface KeptSync {
  connection: string
  connector: string
  app: string // Gmail
  account: string
  keeps: string // the connector's own name for it: Events
  name: string // as a person reads it: Calendar
  often: string
  scheduled: boolean // copied again by itself, on a schedule
  on: boolean
  state: Connection['state']
  problem: string | null
  lastAt: string | null
  table: { id: string; name: string; rows: number } | null // where its rows are
}

// Every ready-made sync of the connections a person sees: those on, and with `offered` those they
// could turn on; one that was on and has rows still shows, switched off.
export function syncsOf(
  service: ConnectorService,
  world: World,
  options: { offered?: boolean } = {},
): KeptSync[] {
  return world.connections.list().flatMap((k) => {
    const c = service.find(k.connector)
    if (!c) return []
    const kept = keptOf(c, k)
    return offersOf(c).flatMap((name): KeptSync[] => {
      const t = c.tables.length ? tableOf(world, c, name) : undefined
      const on = k.state !== 'paused' && kept.includes(name)
      const copied = copiedBy(world, k.id, t)
      if (!on && !copied && !options.offered) return []
      return [
        {
          connection: k.id,
          connector: k.connector,
          app: c.manifest.title,
          account: k.account,
          keeps: name,
          name: called(name),
          often: oftenWords(c.manifest.syncEveryMinutes),
          scheduled: !!c.manifest.syncEveryMinutes,
          on,
          state: k.state,
          problem: on ? k.health : null,
          lastAt: k.lastSyncAt,
          table: t ? { id: t.id, name: t.name, rows: world.records.count(t.id) } : null,
        },
      ]
    })
  })
}

// Whether a connection's reads have ever brought rows into a table (or files).
const copiedBy = (world: World, connection: string, t: Table | undefined): boolean =>
  all<{ n: number }>(
    world.db,
    'SELECT added AS n FROM read_totals WHERE connection_id = ? AND tbl = ?',
    connection,
    t?.id ?? 'files',
  ).some((r) => r.n > 0)

// One ready-made sync turned on (its first copy starts at once) or off (what it copied stays).
export function keep(
  service: ConnectorService,
  world: World,
  want: { connection: string; keeps: string; on: boolean },
  ctx: WriteCtx,
): KeptSync {
  const k = world.connections.get(want.connection)
  const c = k && service.find(k.connector)
  if (!k || !c) throw new Refused('That connection is not there.')
  const name = offersOf(c).find((t) =>
    [t, called(t)].some((x) => x.toLowerCase() === want.keeps.trim().toLowerCase()),
  )
  if (!name)
    throw new Refused(
      offersOf(c).length
        ? `${c.manifest.title} can keep ${offersOf(c).map(called).join(', ')} in Alpha, not ${want.keeps}.`
        : `${c.manifest.title} has nothing ready-made to keep: a module's workflow reads it and keeps what it needs.`,
    )
  const now = keptOf(c, k)
  if (now.includes(name) !== want.on) {
    world.connections.keep(k.id, want.on ? [...now, name] : now.filter((t) => t !== name))
    world.line({
      actor: ctx.actor,
      kind: 'connection',
      words: want.on
        ? `Keeps ${called(name)} from ${c.manifest.title} (${k.account}) in Alpha, ${oftenWords(c.manifest.syncEveryMinutes).toLowerCase()}.`
        : `Stopped keeping ${called(name)} from ${c.manifest.title} (${k.account}) in Alpha. What it copied stays.`,
      data: { connection: k.id, keeps: name, on: want.on },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
    })
  }
  if (want.on) void service.sync(k.id)
  return syncsOf(service, world, { offered: true }).find(
    (s) => s.connection === k.id && s.keeps === name,
  ) as KeptSync
}
