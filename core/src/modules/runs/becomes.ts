// A workflow that starts when a row becomes a state (rules W7): each run is handed every row of
// the table that reached the value since the workflow last looked, whoever set it, oldest first,
// and the rows its last run did not reach in its minutes before them. A row that left the state and
// came back is handed again; a value the workflow set itself starts nothing.
import { type Trigger, triggersOf } from '@alpha/kit-sdk'
import { all, one } from '../../world/db.ts'
import type { Field } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import type { Automation } from '../automations.ts'
import { type RowOut, rowOut, tableNamed } from './rows.ts'

type Becomes = Extract<Trigger, { becomes: string }>

const LINE_KINDS = ['wrote', 'changed', 'landed', 'reverted']

const holds = (v: unknown, value: string) =>
  (Array.isArray(v) ? v : [v]).some(
    (x) => typeof x === 'string' && x.toLowerCase() === value.toLowerCase(),
  )

// The choice field a start watches: the one named, or the one field of the table offering it.
export function fieldOf(t: { fields: Field[] }, b: Becomes): Field | undefined {
  const offer = t.fields.filter(
    (f) =>
      f.kind === 'choice' &&
      (!b.field || f.name.toLowerCase() === b.field.toLowerCase()) &&
      f.choices.some((c) => c.toLowerCase() === b.becomes.toLowerCase()),
  )
  return offer.length === 1 ? offer[0] : undefined
}

// The rows a line wrote or changed, as its data names them.
function rowsOf(data: Record<string, unknown>): string[] {
  const d = data as {
    records?: unknown
    ids?: { added?: unknown; changed?: unknown }
    changed?: unknown
    back?: unknown
  }
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])
  return [
    ...list(d.records),
    ...list(d.ids?.added),
    ...list(d.ids?.changed),
    ...list(d.changed),
    ...list(d.back),
  ]
}

// The rows that became the state of one start since the journal's line `seen`, oldest first.
function became(world: World, a: Automation, b: Becomes, seen: number): string[] {
  const table = tableNamed(world, a, b.in)
  const field = table && fieldOf(table, b)
  if (!table || !field) return []
  const at = one<{ at: string }>(world.db, 'SELECT at FROM journal WHERE id = ?', seen)?.at ?? ''
  const order = new Map<string, number>()
  for (const l of world.lines({ after: seen, kinds: LINE_KINDS })) {
    const d = l.data as { table?: string; tables?: unknown }
    const tables = Array.isArray(d.tables) ? d.tables : [d.table]
    if (!tables.includes(table.id)) continue
    if (l.actor.kind === 'automation' && l.actor.id === a.name) continue
    for (const id of rowsOf(l.data)) order.set(id, l.id)
  }
  const out: [string, number][] = []
  for (const [id, lineId] of order) {
    const now = world.records.get(id)
    if (!now || now.table.id !== table.id || !holds(now.record.values[field.slug], b.becomes))
      continue
    const made = one<{ created_at: string }>(
      world.db,
      'SELECT created_at FROM records WHERE id = ?',
      id,
    )
    // a row made since, or one that held another value at some point since (a version kept)
    const before = all<{ vals: string }>(
      world.db,
      'SELECT vals FROM versions WHERE record_id = ? AND (line_id > ? OR (line_id IS NULL AND replaced_at > ?))',
      id,
      seen,
      at,
    )
    const was = before.some(
      (v) => !holds((JSON.parse(v.vals) as Record<string, unknown>)[field.id], b.becomes),
    )
    if ((made && made.created_at > at) || was) out.push([id, lineId])
  }
  return out.sort((x, y) => x[1] - y[1]).map(([id]) => id)
}

// What a workflow that starts on a state is handed: the rows it left last time that are still in
// the state, then those that became it since; none when it has no such start.
export function becameRows(world: World, a: Automation, left: string[]): RowOut[] | null {
  const starts = triggersOf(a.trigger).filter((t): t is Becomes => 'becomes' in t)
  if (!starts.length) return null
  const seen = Number(a.cursor ?? 0)
  const ids = new Set<string>()
  for (const id of left) {
    const r = world.records.get(id)
    if (
      r &&
      starts.some((b) => {
        const t = tableNamed(world, a, b.in)
        const f = t && fieldOf(t, b)
        return f && r.table.id === t.id && holds(r.record.values[f.slug], b.becomes)
      })
    )
      ids.add(id)
  }
  for (const b of starts) for (const id of became(world, a, b, seen)) ids.add(id)
  return [...ids].map((id) => rowOut(world, id)).filter((r): r is RowOut => !!r)
}

// Whether a workflow that starts on a state has a row to hand now.
export function anyBecame(world: World, a: Automation, left: string[]): boolean {
  return (becameRows(world, a, left)?.length ?? 0) > 0
}
