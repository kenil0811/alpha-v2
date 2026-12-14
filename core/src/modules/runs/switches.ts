// A source switched off on its row (the workflows design, Kenil's call 5 of 6 Dec): the core keeps
// the switch beside the row, never a field the builder must add to its table, and a workflow's step
// that reads the table passes the row by. Switching is the person's, and the journal keeps it.
import { all, now, one, run } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import type { World } from '../../world/world.ts'
import { automations } from '../automations.ts'

// The workflows whose steps read a table's rows one by one: none, and its rows have no switch.
export function readersOf(world: World, t: { name: string; module: { id: string } }): string[] {
  return automations(world, t.module.id)
    .filter((a) => a.steps.some((s) => s.reads?.toLowerCase() === t.name.toLowerCase()))
    .map((a) => a.name)
}

// What each row of a list read one by one gave the last time it was read (the job search plan, 13
// Dec: run results are never columns of the list): when, and its words or why it failed, from the
// runs of the steps that read it, kept on each step's run. A row no run reached has none.
export function lastReads(
  world: World,
  t: { id: string; name: string; module: { id: string } },
): Record<string, { at: string; ok: boolean; words: string }> {
  const out: Record<string, { at: string; ok: boolean; words: string }> = {}
  const rows = new Set(world.records.ids(t.id))
  for (const r of all<{ started_at: string; data: string }>(
    world.db,
    `SELECT r.started_at, r.data FROM runs r JOIN automations a ON a.id = r.automation_id
     WHERE a.module_id = ? AND json_extract(r.data, '$.rows') IS NOT NULL
     ORDER BY r.started_at DESC LIMIT 50`,
    t.module.id,
  )) {
    const got =
      (
        JSON.parse(r.data) as {
          rows?: { id: string; ok: boolean | null; words?: string | null; error?: string }[]
        }
      ).rows ?? []
    for (const x of got) {
      if (!rows.has(x.id) || out[x.id] || x.ok === null) continue
      out[x.id] = {
        at: r.started_at,
        ok: x.ok,
        words: (x.ok ? x.words : x.error)?.trim() || (x.ok ? 'Read.' : 'It failed.'),
      }
    }
  }
  return out
}

// The rows of a table switched off.
export function switchedOff(world: World, tableId: string): string[] {
  return all<{ record_id: string }>(
    world.db,
    'SELECT s.record_id FROM row_switches s JOIN records r ON r.id = s.record_id WHERE r.table_id = ?',
    tableId,
  ).map((r) => r.record_id)
}

export function switchRow(world: World, record: string, on: boolean, user: string): void {
  const got = world.records.get(record)
  if (!got) throw new Refused('That row is not there any more.')
  const readers = readersOf(world, got.table)
  if (!readers.length)
    throw new Refused(`No workflow reads ${got.table.name} row by row, so its rows have no switch.`)
  const off = !!one(world.db, 'SELECT 1 FROM row_switches WHERE record_id = ?', record)
  if (off === !on) return
  if (on) run(world.db, 'DELETE FROM row_switches WHERE record_id = ?', record)
  else
    run(
      world.db,
      'INSERT INTO row_switches (record_id, off_at, off_by) VALUES (?, ?, ?)',
      record,
      now(),
      user,
    )
  const name = world.rowName(got.table, got.record.values) || 'A row'
  world.line({
    actor: { kind: 'person', id: user },
    kind: 'row_switched',
    words: on
      ? `Switched ${name} on: ${readers.join(' and ')} reads it again.`
      : `Switched ${name} off: ${readers.join(' and ')} passes it by.`,
    data: { record, table: got.table.id, on },
    user,
    module: got.table.module.id,
  })
}
