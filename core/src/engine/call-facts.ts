// What a call of Alpha's is, for the boundaries (gate.ts): the automation whose run it serves, the
// fields it writes, the rows a send is about, and a change as its card asks it and a yes covers it.
import { findField, type Table } from '../world/shape/index.ts'
import { taskOfTurn } from '../world/tasks/types.ts'
import type { World } from '../world/world.ts'

// The automation whose run a turn serves: its task's, or the task above it's, up to the one a
// automation woke.
export function automationOf(world: World, turn: string | null | undefined): string | null {
  let id = taskOfTurn(turn)
  for (let hop = 0; id && hop < 8; hop++) {
    const t = world.tasks.get(id)
    if (!t) return null
    if (t.automation) return t.automation
    id = t.parent
  }
  return null
}

// The fields a write or a change sets, by id; a name no field has is left to the tool to refuse.
export function fieldsOf(table: Table, input: Record<string, unknown>): string[] {
  const rows = Array.isArray(input.rows)
    ? (input.rows as { values?: Record<string, unknown> }[])
    : []
  const ids = new Set<string>()
  for (const r of rows)
    for (const k of Object.keys(r?.values ?? {}))
      try {
        ids.add(findField(table, k).id)
      } catch {
        // not a field of the table
      }
  return [...ids]
}

// A world tool's call as a yes covers it: a write's or a change's rows without the provenance
// the model gives each, which says where a value came from, not what changes.
export function sameCall(tool: string, input: Record<string, unknown>): Record<string, unknown> {
  if ((tool !== 'write' && tool !== 'change') || !Array.isArray(input.rows)) return input
  const { asked_in: _asked, ...rest } = input
  return {
    ...rest,
    rows: (input.rows as Record<string, unknown>[]).map((r) => {
      const { provenance: _p, per_field: _f, ...row } = r ?? {}
      return row
    }),
  }
}

// The modules whose rows hold a send's recipients, by an address field: an email to a lead's
// contact is about that lead (rules K4).
export function rowsTo(world: World, input: Record<string, unknown>): string[] {
  const to = [input.to, input.cc, input.bcc]
    .filter((x): x is string => typeof x === 'string')
    .flatMap((x) => x.split(/[,;]/))
    .map((x) => x.trim())
    .filter((x) => x.includes('@'))
  if (!to.length) return []
  const asked = [...new Set([...to, ...to.map((x) => x.toLowerCase())])]
  const out = new Set<string>()
  for (const t of world.shape.tables())
    for (const f of t.fields.filter((x) => x.kind === 'email'))
      if (world.records.idsWhere(t.id, f.id, asked).length) out.add(t.module.id)
  return [...out]
}

// A change of one row as a card asks it: "Change State to Closed in Months", a sensitive field's
// value kept out.
export function changeWords(table: Table, input: Record<string, unknown>): string | null {
  const rows = Array.isArray(input.rows)
    ? (input.rows as { values?: Record<string, unknown> }[])
    : []
  if (rows.length !== 1 || !rows[0]?.values) return null
  const parts = Object.entries(rows[0].values).map(([k, v]) => {
    let f: ReturnType<typeof findField> | undefined
    try {
      f = findField(table, k)
    } catch {
      f = undefined
    }
    const name = f?.name ?? k
    if (f?.sensitive || v === null || typeof v === 'object') return name
    return `${name} to ${String(v)}`
  })
  return parts.length ? `Change ${parts.join(', ')} in ${table.name}` : null
}
