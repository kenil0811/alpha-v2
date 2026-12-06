// An agent's try never writes the firm's rows (docs/rules.md, D14): it runs in a world of its own
// on made-up rows, and a run in the firm's world takes the person's own words asking for it now.
import type { BrowserEngine } from '@alpha/connector-sdk'
import type { Tooling } from '../engine/tools/common.ts'
import { runTools } from '../engine/tools/run.ts'
import { automations } from '../modules/automations.ts'
import { keep } from '../modules/keep.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const NEXT = `export default async (alpha) => {
  const { row } = alpha.input
  await alpha.rows.land('Supplier visits', [{ key: row.id + ':next', values: { Supplier: row.id, Day: '2026-12-01' } }])
  return { words: 'Added the next visit' }
}
`
const BUTTON = `---
name: Add the next visit
trigger: { row: Suppliers, button: Add the next visit }
steps:
  - name: Add the next visit
    does: Adds the next visit to a supplier.
    runs: { script: scripts/next/run.js }
touches: [Supplier visits]
effects: []
---
Adds the next visit to a supplier.
`

// The Bakery with a table of visits and a row's button that adds one, kept as an agent keeps them.
async function withButton(w: RuleWorld) {
  const bakery = w.world.shape.module('Bakery')
  if (!bakery) throw new Error('The rule world has no Bakery.')
  const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: 't1' }
  w.world.shape.makeTable(
    bakery.id,
    'Supplier visits',
    [
      { name: 'Supplier', kind: 'relation', relatesTo: w.table('Suppliers').id },
      { name: 'Day', kind: 'date' },
    ],
    ctx,
  )
  await keep(w.world, bakery, 'scripts/next/run.js', NEXT, ctx)
  await keep(w.world, bakery, 'workflows/add-the-next-visit.md', BUTTON, ctx)
  const engine = {} as unknown as BrowserEngine
  const tooling = {
    world: w.world,
    here: w.here,
    hands: { runner: new AutomationRunner(w.world, () => engine), browser: () => engine },
    ctx: () => ({ actor: { kind: 'alpha' }, user: w.user.id, turn: 't1', said: null }),
  } as unknown as Tooling
  const run = runTools(tooling)[0]
  if (!run) throw new Error('No run tool.')
  return (input: Record<string, unknown>) => run.handler({ module: 'Bakery', ...input })
}

// Every row of the firm's world, by table, to see that nothing changed.
const rowsOf = (w: RuleWorld) =>
  JSON.stringify(
    w.world.shape.tables().map((t) => [t.name, w.world.records.list(t.id).map((r) => r.values)]),
  )

rule('D14', 'an agent’s try never writes the firm’s rows', {
  cases: {
    'a try presses a row’s button on a made-up row, in a world of its own': async (w) => {
      const run = await withButton(w)
      const before = rowsOf(w)
      const r = await run({
        automation: 'Add the next visit',
        rows: { Suppliers: [{ Name: 'Mill Lane Flour' }] },
        on: 'Mill Lane Flour',
      })
      const said = JSON.parse(r.content.map((c) => ('text' in c ? c.text : '')).join('')) as {
        state: string
        left: { table: string; added: unknown[] }[]
      }
      return (
        said.state === 'ok' &&
        said.left.some((l) => l.table === 'Supplier visits' && l.added.length === 1) &&
        rowsOf(w) === before
      )
    },
    'a run in the firm’s world takes the person’s own words, quoted': async (w) => {
      const run = await withButton(w)
      const harbor = w.world.records.list(w.table('Suppliers').id)[0]?.id
      const before = rowsOf(w)
      const unasked = await run({
        automation: 'Add the next visit',
        input: { row: { id: harbor, table: 'Suppliers' } },
        real: true,
        asked_in: 'add a visit for Harbor',
      })
      const refused = !!unasked.isError && rowsOf(w) === before
      // the person's message this turn is "Tidy up the suppliers."
      const asked = await run({
        automation: 'Add the next visit',
        input: { row: { id: harbor, table: 'Suppliers' } },
        real: true,
        asked_in: 'tidy up the suppliers',
      })
      await new Promise((r) => setTimeout(r, 1500))
      return refused && !asked.isError && rowsOf(w) !== before
    },
  },
})

rule('D15', 'nothing untried runs on the firm’s rows: a kept automation waits for a passing try', {
  cases: {
    'kept before a try, it waits paused; tried, keeping it again switches it on': async (w) => {
      const run = await withButton(w)
      const state = () =>
        automations(w.world, w.table('Suppliers').module.id).find(
          (a) => a.name === 'Add the next visit',
        )?.state
      const before = state()
      await run({
        automation: 'Add the next visit',
        rows: { Suppliers: [{ Name: 'Mill Lane Flour' }] },
        on: 'Mill Lane Flour',
      })
      const bakery = w.table('Suppliers').module
      const ctx = { actor: { kind: 'alpha' as const }, user: w.user.id, turn: 't1' }
      await keep(w.world, bakery, 'workflows/add-the-next-visit.md', undefined, ctx)
      const after = state()
      // its script changed: paused again until it is tried
      await keep(
        w.world,
        bakery,
        'scripts/next/run.js',
        NEXT.replace('2026-12-01', '2026-12-02'),
        ctx,
      )
      return before === 'paused' && after === 'on' && state() === 'paused'
    },
  },
})
