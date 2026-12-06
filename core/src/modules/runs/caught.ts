// The rows each line of a step caught, as its script answered them (rules W10): kept on the step's
// own run, a line of the table the step decides by alone, and a row only when that run was handed
// it, worked through it or wrote it, so a line's count never names a row the step did not touch.
import { run as exec, json, one, parse } from '../../world/db.ts'
import type { World } from '../../world/world.ts'

export type Caught = Record<string, string[]> // a line's row id → the rows it caught

function caughtOf(answer: unknown): Caught {
  const c = (answer as { caught?: unknown } | null)?.caught
  if (!c || typeof c !== 'object' || Array.isArray(c)) return {}
  const out: Caught = {}
  for (const [line, ids] of Object.entries(c))
    if (Array.isArray(ids)) out[line] = ids.filter((x): x is string => typeof x === 'string')
  return out
}

export function keepCaught(
  world: World,
  run: string,
  answers: unknown[],
  lines: Set<string>, // the rows of the table of lines the step decides by
  touched: Set<string>,
): void {
  const kept: Record<string, Set<string>> = {}
  for (const a of answers)
    for (const [line, ids] of Object.entries(caughtOf(a))) {
      if (!lines.has(line)) continue
      const into = kept[line] ?? new Set<string>()
      for (const id of ids) if (touched.has(id)) into.add(id)
      kept[line] = into
    }
  if (!Object.keys(kept).length) return
  const was = parse<Record<string, unknown>>(
    one<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data ?? '{}',
    {},
  )
  const caught = Object.fromEntries(Object.entries(kept).map(([l, ids]) => [l, [...ids]]))
  exec(world.db, 'UPDATE runs SET data = ? WHERE id = ?', json({ ...was, caught }), run)
}

// What a step's run caught, line by line.
export const caughtIn = (world: World, run: string): Caught =>
  parse<{ caught?: Caught }>(
    one<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data ?? '{}',
    {},
  ).caught ?? {}
