// A row as a workflow's step is handed it, and a table a step names, found from its module first.
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import type { Automation } from '../automations.ts'
import { usedTable } from './walls.ts'

// A row by field key (or name), with its table's name and its own.
export interface RowOut {
  id: string
  table: string
  name: string
  values: Record<string, unknown>
}

export function rowOut(world: World, id: string): RowOut | null {
  const got = world.records.get(id)
  if (!got) return null
  return {
    id,
    table: got.table.name,
    name: world.rowName(got.table, got.record.values) || 'A row',
    values: Object.fromEntries(
      got.table.fields.map((f) => [f.key ?? f.name, got.record.values[f.slug] ?? null]),
    ),
  }
}

// A row as a woken agent is told it: its id and values by name, the rows that are part of it (each
// table's with its ids), and its files, so it works on this one and no other.
export function rowTold(world: World, id: string): Record<string, unknown> | null {
  const row = rowOut(world, id)
  const t = world.records.get(id)?.table
  if (!row || !t) return null
  const filled = (v: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== ''))
  const parts = world.shape.partsOf(t.id).map(({ table, field }) => {
    const f = table.fields.find((x) => x.id === field)
    const rows = world.records
      .list(table.id)
      .filter((r) => f && [r.values[f.slug]].flat().includes(id))
      .flatMap((r) => rowOut(world, r.id) ?? [])
      .map((r) => ({ id: r.id, ...filled(r.values) }))
    return [table.name, { linked_by: f?.name, rows }] as const
  })
  return {
    table: row.table,
    id,
    name: row.name,
    values: filled(row.values),
    ...(parts.length ? { parts: Object.fromEntries(parts) } : {}),
    files: world.rowFiles(id).map((x) => ({ name: x.file.name, kind: x.kind })),
  }
}

// A table by name: the workflow's module's own (or a module inside it), one of a module it names in
// its uses, else any by that name.
export function tableNamed(world: World, a: Automation, name: string): Table | undefined {
  const own = a.module
    ? world.shape
        .within(a.module)
        .flatMap((id) => world.shape.tables(id))
        .find((t) => t.name.toLowerCase() === name.toLowerCase())
    : undefined
  const dir = a.module ? world.shape.module(a.module)?.dir : undefined
  return own ?? (dir ? usedTable(world, dir, name) : undefined) ?? world.shape.table(name)
}
