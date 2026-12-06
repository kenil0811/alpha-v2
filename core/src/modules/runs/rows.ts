// A row as a workflow's step is handed it, and a table a step names, found from its module first.
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import type { Automation } from '../automations.ts'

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

// A table by name: the workflow's module's own (or a module inside it), else any by that name.
export function tableNamed(world: World, a: Automation, name: string): Table | undefined {
  const own = a.module
    ? world.shape
        .within(a.module)
        .flatMap((id) => world.shape.tables(id))
        .find((t) => t.name.toLowerCase() === name.toLowerCase())
    : undefined
  return own ?? world.shape.table(name)
}
