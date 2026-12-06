// What a step's run wrote, table by table and field by field (the workflows design, step 4): read
// from the journal's lines of that run and the versions they tagged, never from its words (rules
// W5, W10), and kept on the run as the step ends, so its tile and its panel count from records
// without reading a long list again on every look.
import { all, run as exec, json, one, parse } from '../../world/db.ts'
import type { World } from '../../world/world.ts'
import type { StepFile } from '../automations.ts'

export interface Wrote {
  // by table id: how many rows it added and changed, and how many rows each field was written on
  tables: Record<string, { added: number; changed: number; fields: Record<string, number> }>
  outcomes: Record<string, string[]> // an outcome's name → the rows its choices were written on
}

const KINDS = ['wrote', 'changed', 'landed']
type Data = { table?: string; records?: string[]; ids?: { added?: string[] } }

// A value as written holds a choice: the choice itself, or among a list of them.
const holds = (v: unknown, choice: string) =>
  Array.isArray(v) ? v.map(String).includes(choice) : v !== null && String(v) === choice
const given = (v: unknown) =>
  v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)

// What these runs (and an agent's task) wrote, by field: an added row's values as it was added,
// then what each line of the run wrote on a row, later lines over earlier.
export function wroteIn(world: World, runs: string[], task: string | null, step: StepFile): Wrote {
  const lines = [
    ...runs.flatMap((id) => world.lines({ run: id, kinds: KINDS })),
    ...(task ? world.lines({ turnPrefix: `task:${task}:`, kinds: KINDS }) : []),
  ]
  const added = new Map<string, string>() // row → table id
  for (const l of lines) {
    const d = l.data as Data
    const rows = l.kind === 'wrote' ? d.records : l.kind === 'landed' ? d.ids?.added : []
    for (const r of rows ?? []) added.set(r, d.table ?? '')
  }
  const written = new Map<string, { table: string; vals: Record<string, unknown> }>()
  // an added row as it was added: the first version kept of it when it changed since
  const first = new Map<string, Record<string, unknown>>()
  for (const v of all<{ record_id: string; vals: string }>(
    world.db,
    `SELECT record_id, vals FROM versions WHERE record_id IN (SELECT value FROM json_each(?))
     ORDER BY record_id, version`,
    json([...added.keys()]),
  ))
    if (!first.has(v.record_id)) first.set(v.record_id, parse<Record<string, unknown>>(v.vals, {}))
  for (const [id, table] of added) {
    const vals = first.get(id) ?? world.records.rawValues(id)?.vals ?? {}
    written.set(id, {
      table,
      vals: Object.fromEntries(Object.entries(vals).filter(([, x]) => given(x))),
    })
  }
  const changedBy = lines.filter((l) => l.kind !== 'wrote').map((l) => l.id)
  for (const v of all<{ record_id: string; wrote: string; table_id: string }>(
    world.db,
    `SELECT v.record_id, v.wrote, r.table_id FROM versions v JOIN records r ON r.id = v.record_id
     WHERE v.line_id IN (SELECT value FROM json_each(?)) ORDER BY v.line_id`,
    json(changedBy),
  )) {
    const w = parse<{ vals?: Record<string, unknown> }>(v.wrote, {}).vals ?? {}
    const was = written.get(v.record_id)
    written.set(v.record_id, { table: v.table_id, vals: { ...(was?.vals ?? {}), ...w } })
  }
  const out: Wrote = { tables: {}, outcomes: {} }
  for (const [id, w] of written) {
    const into = out.tables[w.table] ?? { added: 0, changed: 0, fields: {} }
    out.tables[w.table] = into
    if (added.has(id)) into.added++
    else into.changed++
    const t = world.shape.table(w.table)
    for (const f of Object.keys(w.vals)) {
      const name = t?.fields.find((x) => x.id === f)?.name ?? f
      into.fields[name] = (into.fields[name] ?? 0) + 1
    }
    // the outcomes whose every choice this row was written with
    for (const o of step.outcomes) {
      const sets = o.sets ? Object.entries(o.sets) : []
      const meets = sets.every(([field, choice]) => {
        const f = t?.fields.find((x) => x.name.toLowerCase() === field.toLowerCase())
        return !!f && holds(w.vals[f.id], choice)
      })
      if (sets.length && meets) out.outcomes[o.name] = [...(out.outcomes[o.name] ?? []), id]
    }
  }
  return out
}

const dataOf = (world: World, run: string) =>
  parse<Record<string, unknown>>(
    one<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data ?? '{}',
    {},
  )

// Kept on the step's run as it ends.
export function keepWrote(world: World, run: string, wrote: Wrote): void {
  exec(
    world.db,
    'UPDATE runs SET data = ? WHERE id = ?',
    json({ ...dataOf(world, run), wrote }),
    run,
  )
}

// What a step's run wrote: kept as it ended, else read now (a step whose agent still works).
export const wroteOf = (world: World, run: string, task: string | null, step: StepFile): Wrote =>
  (dataOf(world, run).wrote as Wrote | undefined) ?? wroteIn(world, [run], task, step)
