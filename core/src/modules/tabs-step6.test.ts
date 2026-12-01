// Tabs on every row, step 6: what a tab relies on (its relies_on and the fields its results were
// made from) is checked, a card per tab waits on Home while something is gone and goes once it is
// back; an agent reads and saves a tab through its own tool; a dropped tab's saved versions stay
// with their row. The maker is a stand-in: tests never call the model.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tabTools } from '../engine/tools/tab.ts'
import { monthOf } from '../world/day.ts'
import { missingOf, syncTabNeeds } from '../world/tabs/needs.ts'
import type { RunReads } from '../world/tabs/reads.ts'
import { keptVersionsOf } from '../world/tabs/results.ts'
import { syncAllTabs, syncTabs } from '../world/tabs/store.ts'
import { World } from '../world/world.ts'
import { install, update } from './kits/index.ts'
import type { AutomationRunner } from './runs/runner.ts'
import { type ChooserView, choosersFor, makeTab, saveTabVersion, tabDef } from './tabs.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const said = { actor: { kind: 'person' as const, id: 'u_1' } }
let home: string
let world: World

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-tabs-6-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  await install(world, join(KITS, 'ledger-tabs'), ctx)
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const tableId = (name: string) => (world.shape.table(name) as { id: string }).id
const add = (table: string, values: Record<string, unknown>) =>
  world.records.add(
    tableId(table),
    [{ values, provenance: { kind: 'estimated', basis: 'a test' } }],
    said,
  )[0] as string
const tab = (key: string) => {
  const t = world.db.prepare('SELECT id FROM tabs WHERE key = ?').get(key) as { id: string }
  return tabDef(world, t.id) as NonNullable<ReturnType<typeof tabDef>>
}
const usd = (amount: number) => ({ amount, currency: 'USD' })
const maker = {
  reads: new Map<string, RunReads>(),
  async runScript(
    _m: unknown,
    _s: string,
    _i: unknown,
    _l: string,
    _a: unknown,
    _w: unknown,
    id: string,
  ) {
    return {
      id,
      state: 'ok',
      words: '',
      result: {
        tab: 'made',
        values: {
          revenue: { value: usd(1), source: { table: 'Months', row: 'r_x', field: 'revenue' } },
          moved: { value: 'Steady.', source: { written: true } },
        },
      },
    }
  },
} as unknown as AutomationRunner

function made() {
  const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
  add('Months', { Client: harbor, Month: 'October 2026', Revenue: usd(48200), Costs: usd(31900) })
  return harbor
}

describe('what a tab relies on', () => {
  it('says a field its results came from is gone after a kit drops it, with one card on Home', async () => {
    const harbor = made()
    await makeTab(world, maker, tab('report'), harbor, {}, { user: 'u_1' })
    expect(missingOf(world, tab('report').id)).toEqual([])
    await update(world, 'Ledger', join(KITS, 'ledger-tabs-2'), ctx)
    expect(missingOf(world, tab('report').id)).toEqual([
      'Revenue in Months, which Ledger 0.2.0 removed',
    ])
    const cards = world.cards
      .waiting()
      .filter((c) => c.restsOn.some((r) => r.startsWith('tab-needs:')))
    expect(cards.map((c) => c.words)).toEqual([
      'The Report tab needs Revenue in Months, which Ledger 0.2.0 removed.',
    ])
    // nothing new is made while it lacks Revenue; its last result stays
    expect(await makeTab(world, maker, tab('report'), harbor, {}, { user: 'u_1' })).toBe('failed')
    // the same check again opens no second card
    syncTabNeeds(world)
    expect(
      world.cards.waiting().filter((c) => c.restsOn.some((r) => r.startsWith('tab-needs:'))),
    ).toHaveLength(1)
  })

  it('says a component it relies on is gone, and withdraws its card once it is back', () => {
    world.db
      .prepare("UPDATE tabs SET relies_on = ? WHERE key = 'overview'")
      .run(JSON.stringify({ components: ['stages'] }))
    expect(missingOf(world, tab('overview').id)).toEqual([
      'the stages component, which is no longer there',
    ])
    syncTabNeeds(world)
    expect(world.cards.waiting()).toHaveLength(1)
    world.db.prepare("UPDATE tabs SET relies_on = NULL WHERE key = 'overview'").run()
    syncTabNeeds(world)
    expect(world.cards.waiting()).toHaveLength(0)
  })
})

describe('the agents’ tab tool', () => {
  it('reads a tab as data and saves a version with an edit, marked as the agent’s', async () => {
    const harbor = made()
    await makeTab(world, maker, tab('overview'), harbor, {}, { user: 'u_1' })
    const [entry] = tabTools({
      world,
      here: {} as never,
      ctx: () => ({ actor: { kind: 'alpha', id: 'a_acc' }, user: 'u_1', turn: null, said: null }),
    })
    if (!entry) throw new Error('no tab tool')
    const text = async (input: Record<string, unknown>) =>
      JSON.parse(
        ((await entry.handler(input)) as { content: { text: string }[] }).content[0]?.text ?? '{}',
      )
    expect(await text({ action: 'list', row: harbor })).toEqual([
      { tab: 'report', title: 'Report', made: true },
      { tab: 'overview', title: 'Overview', made: true },
    ])
    const read = await text({ action: 'read', row: harbor, tab: 'overview' })
    expect(read).toMatchObject({ state: 'made', values: { moved: { value: 'Steady.' } } })
    const saved = await text({
      action: 'save',
      row: harbor,
      tab: 'overview',
      name: 'Shorter',
      edits: { moved: 'Calm.' },
    })
    expect(saved).toMatchObject({
      values: { moved: { value: 'Calm.', edited: { by: 'agent:a_acc' } } },
    })
  })
})

describe('a dropped tab’s saved versions', () => {
  it('stay with their row, readable, with the tab’s title as it was', async () => {
    const harbor = made()
    await makeTab(world, maker, tab('overview'), harbor, {}, { user: 'u_1' })
    saveTabVersion(world, tab('overview'), harbor, {
      choice: {},
      from: null,
      name: 'October',
      words: {},
      by: 'person:u_1',
    })
    world.db.prepare("UPDATE tabs SET key = 'gone' WHERE key = 'overview'").run()
    syncTabs(world, world.shape.modules().find((m) => m.name === 'Ledger') as never)
    expect(keptVersionsOf(world.db, harbor)).toEqual([
      expect.objectContaining({
        name: 'October',
        tab: 'Overview',
        values: expect.objectContaining({ moved: expect.anything() }),
      }),
    ])
  })
})

describe('a tab’s table and its month picker', () => {
  it('keeps the tab when its table is renamed: the kit names it by its lasting key', () => {
    const t = world.shape.table('Clients') as { id: string }
    world.shape.rename({ table: t.id }, 'Ledger clients', ctx)
    expect(syncAllTabs(world)).toEqual([])
    expect(tab('report').table_id).toBe(t.id)
  })

  it('offers dates newest first in words, the last full month picked first', () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    const running = `${monthOf()}-01`
    const months = ['2026-01-01', '2025-12-01', running]
    world.db
      .prepare('UPDATE tabs SET choosers = ? WHERE key = ?')
      .run(JSON.stringify([{ key: 'day', label: 'Day', kind: 'list', options: months }]), 'report')
    const { choosers } = choosersFor(world, tab('report'), harbor, {})
    const c = choosers[0] as ChooserView
    expect(c.words['2025-12-01']).toBe('December 2025')
    expect(c.picked).not.toBe(running)
  })
})
