// An app's card on a person's Home (ui-rules O4, Kenil's calls of 30 Nov): offered for each table a
// connected connector gives a Home card (connector-sdk's TableSpec.home), shown only once the
// person adds it, each person's own. Its number leads: the rows new since the person last opened
// the table (a table on their Home is marked opened when they read it), or today's by its date;
// then the newest lines, and the drafts of its connectors that wait on the person.
import type { HomeCard } from '@alpha/connector-sdk'
import { tableOf } from '../connectors/places.ts'
import type { ConnectorService } from '../connectors/service.ts'
import { dayOf, dayOfWhen } from '../world/day.ts'
import { all, one } from '../world/db.ts'
import type { World } from '../world/world.ts'
import { DRAFT } from './drafts.ts'

export interface HomeAppView {
  table: string // the table it reads: the card's key
  name: string
  on: boolean // on this person's Home
  counts: HomeCard['counts']
  count: number
  lines: { row: string; words: string; sub: string | null }[]
  drafts: number // its connectors' drafts waiting on the person
  module: string
}

const APPS = 'home_apps'
const SEEN = 'home_seen:'
const LINES = 3

// The tables on this person's Home, in the order they added them.
export function homeAppIds(world: World, user: string): string[] {
  const kept = world.preference(user, APPS)
  try {
    return kept ? (JSON.parse(kept) as string[]) : []
  } catch {
    return []
  }
}

// On or off this person's Home; added, it counts what comes in from now.
export function setHomeApp(world: World, user: string, table: string, on: boolean): void {
  const ids = homeAppIds(world, user).filter((id) => id !== table)
  world.setPreference(user, APPS, JSON.stringify(on ? [...ids, table] : ids))
  if (on) world.setPreference(user, SEEN + table, new Date().toISOString())
}

// The person read a table: what was new in it is not new any more, when it is on their Home.
export function seenHomeApp(world: World, user: string, table: string): void {
  if (homeAppIds(world, user).includes(table))
    world.setPreference(user, SEEN + table, new Date().toISOString())
}

// Each table a connected connector offers a Home card for, once, with the connectors filling it.
function offered(world: World, connectors: ConnectorService) {
  const out = new Map<string, { home: HomeCard; names: Set<string> }>()
  for (const conn of world.connections.list()) {
    const c = connectors.find(conn.connector)
    for (const spec of c?.tables ?? []) {
      if (!c || !spec.home) continue
      const t = tableOf(world, c, spec.name)
      if (!t) continue
      const had = out.get(t.id)
      if (had) had.names.add(c.manifest.name)
      else out.set(t.id, { home: spec.home, names: new Set([c.manifest.name]) })
    }
  }
  return out
}

// `day`: the person's own day, its edges as the window gives them (W7); else the server's.
export function homeApps(
  world: World,
  connectors: ConnectorService | null | undefined,
  user: string,
  day?: { from: string; to: string },
): HomeAppView[] {
  if (!connectors) return []
  const mine = homeAppIds(world, user)
  const mailer = connectors.mailer()
  const all_ = [...offered(world, connectors)]
  const views = all_.map(([id, { home, names }]): HomeAppView | null => {
    const t = world.shape.table(id)
    if (!t) return null
    const on = mine.includes(id)
    const base = {
      table: id,
      name: home.name ?? t.name,
      on,
      counts: home.counts,
      module: t.module.id,
    }
    if (!on) return { ...base, count: 0, lines: [], drafts: 0 }
    // the rows it counts at all: those holding what `only` names
    let ids = all<{ id: string; created_at: string }>(
      world.db,
      'SELECT id, created_at FROM records WHERE table_id = ? AND gone_at IS NULL',
      id,
    )
    for (const [field, value] of Object.entries(home.only ?? {})) {
      const keep = new Set(world.records.idsWhere(id, field, [value]))
      ids = ids.filter((r) => keep.has(r.id))
    }
    const at = new Map(
      home.date
        ? world.records.column(id, home.date).map((v) => [v.id, String(v.value ?? '')])
        : [],
    )
    const when = (r: { id: string; created_at: string }) => at.get(r.id) || r.created_at
    const today = dayOf()
    const isToday = (w: string) =>
      day
        ? new Date(w) >= new Date(day.from) && new Date(w) < new Date(day.to)
        : dayOfWhen(w) === today
    const seen = world.preference(user, SEEN + id) ?? new Date().toISOString()
    const counted =
      home.counts === 'today'
        ? ids.filter((r) => {
            const w = at.get(r.id)
            return !!w && isToday(w)
          })
        : ids.filter((r) => r.created_at > seen)
    // today's in the order they come, from now on; else the newest first
    const now = new Date().toISOString()
    const ordered =
      home.counts === 'today'
        ? [...counted].sort((a, b) => when(a).localeCompare(when(b))).filter((r) => when(r) >= now)
        : [...ids].sort((a, b) => when(b).localeCompare(when(a)))
    const shown = ordered.slice(0, LINES).map((r) => r.id)
    const words = world.records.valuesOf(shown, fieldId(world, id, home.line[0]))
    const subs = home.line[1] ? world.records.valuesOf(shown, fieldId(world, id, home.line[1])) : []
    // a draft that names no connector goes from the person's mail, whichever sends
    const mail = !!mailer && names.has(mailer)
    const drafts =
      one<{ n: number }>(
        world.db,
        `SELECT count(*) AS n FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?
           AND (json_extract(call, '$.input.connector') IN (${[...names].map(() => '?').join(', ')})
             OR (? AND json_extract(call, '$.input.connector') IS NULL))`,
        DRAFT,
        ...names,
        mail ? 1 : 0,
      )?.n ?? 0
    return {
      ...base,
      count: counted.length,
      lines: shown.map((row, i) => ({
        row,
        words: String(words[i] ?? ''),
        sub: subs[i] == null || subs[i] === '' ? null : String(subs[i]),
      })),
      drafts,
    }
  })
  return views.filter((v): v is HomeAppView => !!v)
}

// A field's id by its name, as the table has it.
function fieldId(world: World, table: string, name: string): string {
  const t = world.shape.table(table)
  return t?.fields.find((f) => f.name.toLowerCase() === name.toLowerCase())?.id ?? name
}
