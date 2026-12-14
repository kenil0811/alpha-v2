// A row's own page as a flow of steps, and its place among the rows that wait for the person, so they go
// from one to the next (the kit format's flow and yours; ui-rules R16).
import type { Table } from '../world/shape/index.ts'
import { tabsOn } from '../world/tabs/store.ts'
import type { World } from '../world/world.ts'
import { fieldOf, same, text } from './drawn-answers.ts'
import type { RowFlow, RowTurn } from './row-types.ts'

type Values = Record<string, unknown>

// The rows that wait for the person, as the kit says (yours), in the order its choices are listed in.
export function yours(world: World, t: Table): string[] {
  const order = Object.entries(t.written?.yours ?? {}).flatMap(([name, any]) => {
    const f = fieldOf(t, name)
    return f ? any.map((c) => [f.slug, c] as const) : []
  })
  return world.records
    .list(t.id)
    .flatMap((r) => {
      const at = order.findIndex(([slug, c]) => same(c, text(r.values[slug])))
      return at < 0 || r.goneAt ? [] : [{ id: r.id, at }]
    })
    .sort((a, b) => a.at - b.at)
    .map((r) => r.id)
}

export function flowOf(
  world: World,
  t: Table,
  row: string,
  values: Values,
): { flow?: RowFlow; turn?: RowTurn } {
  const all = t.written?.yours ? yours(world, t) : null
  const turn: RowTurn | undefined = all ? { rows: all, at: all.indexOf(row) } : undefined
  const w = t.written?.flow
  const now =
    !!w &&
    Object.entries(w.while).some(([name, any]) => {
      const f = fieldOf(t, name)
      return !!f && any.some((c) => same(c, text(values[f.slug])))
    })
  const steps = now
    ? w.steps.flatMap((k) => {
        const tab = tabsOn(world, row).find((x) => x.key.split('/').at(-1) === k)
        return tab?.id ? [tab.id] : []
      })
    : []
  return {
    ...(turn ? { turn } : {}),
    ...(steps.length ? { flow: { steps, no: w?.no ?? null } } : {}),
  }
}
