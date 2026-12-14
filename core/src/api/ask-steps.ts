import type { Drawn } from '@alpha/kit-sdk'
import { automations } from '../modules/automations.ts'
import { askedOf, STEP_ASKS, waitingOn } from '../modules/runs/asks.ts'
import { all } from '../world/db.ts'
import type { Table } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import type { AskStepView, RowWaits } from './ask-types.ts'

// The steps answered on a tab of their rows (the kit format's A tab Alpha draws): no tab of the
// module's beside it.
export const stepsOnTabs = (world: World, module: string): Set<string> =>
  new Set(
    all<{ draws: string }>(
      world.db,
      'SELECT draws FROM tabs WHERE module_id = ? AND draws IS NOT NULL',
      module,
    ).flatMap((t) => (JSON.parse(t.draws) as Drawn).asks.map((a) => a.toLowerCase())),
  )

// The steps of a module that ask the person, each a tab of it, with how many rows wait; but those
// answered on a tab of their rows.
export function askSteps(world: World, module: string): AskStepView[] {
  const drawn = stepsOnTabs(world, module)
  return automations(world)
    .filter((a) => a.module === module)
    .flatMap((a) =>
      a.steps.flatMap((s) =>
        s.asks && !drawn.has(s.name.toLowerCase())
          ? [
              {
                automation: a.id,
                step: s.name,
                kind: s.asks,
                waiting: waitingOn(world, a.id, s.name).length,
              },
            ]
          : [],
      ),
    )
}

// The rows of a table that wait for the person at a step that asks: each its own review, or the
// question one of its relations to this table names it in. A review comes before a question.
export function waitsIn(world: World, t: Table): { waits?: RowWaits } {
  const out: RowWaits = {}
  for (const { id } of all<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?`,
    STEP_ASKS,
  )) {
    const card = world.cards.get(id)
    const asked = card ? askedOf(card) : null
    const got = asked ? world.records.get(asked.row) : undefined
    if (!card?.module || !asked || !got) continue
    const at = { module: card.module, automation: asked.automation, step: asked.step }
    if (got.table.id === t.id) out[asked.row] = at
    else if (asked.fills)
      for (const f of got.table.fields)
        if (f.kind === 'relation' && f.relatesTo === t.id)
          for (const r of [got.record.values[f.slug] ?? []].flat()) out[String(r)] ??= at
  }
  return Object.keys(out).length ? { waits: out } : {}
}
