// What a tab's maker read, kept with what it made, so "figures changed since this was made" is
// exact, never a guess by the clock (the tabs doc's call 27). Alpha records each read a maker makes
// of its module's rows (rows.one, rows.list) as the question it asked: a table and the values its
// rows had to hold. The fingerprint is the answers to those questions as the world holds them now,
// with the row the tab is on and the choice; asked again later, a different answer is a change. A
// maker that read anything else (a connection, a document, the web) cannot be fingerprinted, and
// says so: its tab is never skipped and never said to be unchanged.
import { createHash } from 'node:crypto'
import type { RecordOut as Row } from '../records/index.ts'
import type { World } from '../world.ts'

export interface Read {
  table: string // the table's id
  match: Record<string, unknown> // by field key or name; a relation by the row id it holds
}

// The rows of a table that hold every value asked, in the table's order.
export function matching(world: World, read: Read): Row[] {
  const t = world.shape.table(read.table)
  if (!t) return []
  const fieldOf = (k: string) => t.fields.find((f) => f.key === k || f.name === k)
  const holds = (v: unknown, want: unknown) =>
    Array.isArray(v) ? v.map(String).includes(String(want)) : String(v ?? '') === String(want ?? '')
  return world.records.list(t.id).filter((x) =>
    Object.entries(read.match).every(([k, want]) => {
      const f = fieldOf(k)
      return !!f && holds(x.values[f.slug], want)
    }),
  )
}

// The answers to what the maker asked, with the row and the choice, as one hash.
export function fingerprintOf(
  world: World,
  record: string,
  choice: Record<string, string>,
  reads: Read[],
): string {
  const row = world.records.get(record)?.record.values ?? null
  const answers = reads.map((r) => matching(world, r).map((x) => [x.id, x.values] as const))
  return createHash('sha256')
    .update(JSON.stringify([row, choice, answers]))
    .digest('hex')
    .slice(0, 32)
}

// What one run of a maker read, while it runs: the runner keeps one of these per run.
export interface RunReads {
  reads: Read[]
  untracked: string[] // the calls it made that Alpha cannot fingerprint (connections.read)
}
