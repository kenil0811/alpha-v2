// A value that came in from outside and does not look like what its field holds (docs/rules.md, D23):
// a site's own menu words as a company, an advert as the pay. The row is marked with why, and no
// workflow moves it on until the person says the value is right, or it changes: theirs, or a newer
// read. A doubt is of one value (none, when what the page gave was left out): another in its place
// has none, and one the person gave has none.
import { all, type Db, json, now, one, run } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import type { RecordOut } from './records/types.ts'
import type { Field, Table, WriteCtx } from './shape/index.ts'

export interface Doubt {
  field: Field
  why: string
  at: string
}

const stored = (v: unknown) => json(v ?? null)

// Whether this value of this field was looked at before: doubted, or settled as right.
export function doubtedBefore(db: Db, row: string, field: string, value: unknown): boolean {
  return !!one(
    db,
    'SELECT 1 FROM doubts WHERE record_id = ? AND field_id = ? AND value = ?',
    row,
    field,
    stored(value),
  )
}

export function doubt(
  db: Db,
  d: { row: string; field: string; value: unknown; why: string; run: string | null },
): void {
  if (doubtedBefore(db, d.row, d.field, d.value)) return
  run(
    db,
    `INSERT INTO doubts (record_id, field_id, value, why, run_id, at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (record_id, field_id) DO UPDATE SET value = excluded.value, why = excluded.why,
       run_id = excluded.run_id, at = excluded.at, settled_at = NULL, settled_by = NULL`,
    d.row,
    d.field,
    stored(d.value),
    d.why,
    d.run,
    now(),
  )
}

// The doubts that stand on these rows of a table, by row.
export function doubtsOn(db: Db, table: Table, rows: RecordOut[]): Map<string, Doubt[]> {
  const out = new Map<string, Doubt[]>()
  if (!rows.length) return out
  const by = new Map(rows.map((r) => [r.id, r]))
  for (const d of all<{
    record_id: string
    field_id: string
    value: string
    why: string
    at: string
  }>(
    db,
    `SELECT record_id, field_id, value, why, at FROM doubts WHERE settled_at IS NULL
     AND record_id IN (SELECT value FROM json_each(?)) ORDER BY at`,
    json([...by.keys()]),
  )) {
    const r = by.get(d.record_id)
    const field = table.fields.find((f) => f.id === d.field_id)
    if (!r || !field || r.provenance[field.slug]?.kind === 'stated') continue
    if (stored(r.values[field.slug]) !== d.value) continue
    out.set(r.id, [...(out.get(r.id) ?? []), { field, why: d.why, at: d.at }])
  }
  return out
}

// A newer read of the row says nothing wrong there: what was left out of it is not said any more.
export function endDoubt(db: Db, row: string, field: string): void {
  run(
    db,
    'DELETE FROM doubts WHERE record_id = ? AND field_id = ? AND settled_at IS NULL',
    row,
    field,
  )
}

// The person says the value is right as it is: its doubt is settled, and that value is never
// doubted there again.
export function settle(
  db: Db,
  d: { row: string; field: Field; table: Table; name: string },
  ctx: WriteCtx,
): void {
  if (ctx.actor.kind !== 'person') throw new Refused('Only a person says a value is right.')
  const r = run(
    db,
    'UPDATE doubts SET settled_at = ?, settled_by = ? WHERE record_id = ? AND field_id = ? AND settled_at IS NULL',
    now(),
    ctx.actor.id ?? null,
    d.row,
    d.field.id,
  )
  if (!r.changes) throw new Refused(`Nothing about ${d.field.name} is in doubt there any more.`)
  append(db, {
    actor: ctx.actor,
    kind: 'set',
    words: `Said ${d.field.name} is right on ${d.name}`,
    data: { table: d.table.id, record: d.row, field: d.field.id, right: true },
    user: ctx.user ?? null,
    module: d.table.module.id,
  })
}
