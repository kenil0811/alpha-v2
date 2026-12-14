// A row that waits for the person at a workflow's step, as Home says it: which module it is from, what it
// is and needs in words (the step's says), and the way to where it is answered: the row's own page when
// the step is answered on a tab of it, else the step's screen. A row's name alone says neither (Kenil,
// 14 Dec).
import { automations } from '../modules/automations.ts'
import { askedOf } from '../modules/runs/asks.ts'
import type { Card } from '../world/cards.ts'
import type { World } from '../world/world.ts'
import { stepsOnTabs } from './ask-steps.ts'
import type { CardView } from './card-types.ts'
import { fileOfWorkflow } from './workflow-view.ts'

export function homeOf(world: World, c: Card): NonNullable<CardView['home']> | null {
  const asked = askedOf(c)
  const got = asked ? world.records.get(asked.row) : undefined
  if (!asked || !got || !c.module) return null
  const a = automations(world, c.module).find((x) => x.id === asked.automation)
  const step = a && fileOfWorkflow(world, a)?.steps.find((s) => s.name === asked.step)
  const module = world.shape.module(c.module)
  if (!a || !module) return null
  // a question is answered on the row that asked it, when one of them has a tab for it
  const on = stepsOnTabs(world, module.id).has(asked.step.toLowerCase())
  const by = asked.fills
    ? got.table.fields
        .filter((f) => f.kind === 'relation' && f.relatesTo)
        .flatMap((f) =>
          [got.record.values[f.slug] ?? []].flat().map((id) => world.records.get(String(id))),
        )
        .find((r) => r?.table.written?.opens === 'page')
    : undefined
  const row = by ?? got
  const screen = `#/module/${module.id}/ask/${a.id}/${encodeURIComponent(asked.step)}`
  const things = row.table.name.toLowerCase()
  const says = step?.asks?.says
  return {
    key: `${a.id}:${asked.step}`,
    module: module.name,
    one: (says?.one ?? `{name}: ${asked.step}`).replaceAll('{name}', c.words),
    many: says?.many ?? `{n} ${things} wait for you: ${asked.step}`,
    href: on ? `#/row/${row.record.id}` : `${screen}?row=${asked.row}`,
    all: on ? `#/table/${row.table.id}` : screen,
  }
}
