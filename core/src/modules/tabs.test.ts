// Tabs on every row, step 2: a made tab's maker run for a row and a choice, what it hands back kept
// with its as-of time, a refresh that fails keeping the last, one that does not apply saying why, a
// second ask joining the make under way, the trash keeping what a row's tabs made, and the page
// reading it. The maker is played by a stand-in runner: tests never call the model.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { pageAnswer } from '../pages/pages.ts'
import { bringBack } from '../world/records/trash.ts'
import type { RunReads } from '../world/tabs/reads.ts'
import { currentOf } from '../world/tabs/results.ts'
import { tabsOn } from '../world/tabs/store.ts'
import { World } from '../world/world.ts'
import { install } from './kits/index.ts'
import type { AutomationRunner } from './runs/runner.ts'
import { makeTab, tabDef, tabView } from './tabs.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const said = { actor: { kind: 'person' as const, id: 'u_1' } }
let home: string
let world: World

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-made-tabs-'))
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

// a runner that hands back what the test says, once per make, counting its runs
function standIn(answers: unknown[]) {
  const asked: { script: string; input: unknown }[] = []
  let gate: Promise<void> = Promise.resolve()
  const runner = {
    world,
    owner: null,
    notify: () => undefined,
    reads: new Map<string, RunReads>(),
    // as a maker does: it reads the row's months, by what they hold, then hands back its answer
    async runScript(
      _m: unknown,
      script: string,
      input: { row: { id: string } },
      _label: string,
      _a: unknown,
      _w: unknown,
      runId: string,
    ) {
      asked.push({ script, input })
      runner.reads
        .get(runId)
        ?.reads.push({ table: tableId('Months'), match: { client: input.row.id } })
      await gate
      const a = answers.shift()
      if (a instanceof Error) return { id: runId, state: 'failed', words: a.message, result: null }
      return { id: runId, state: 'ok', words: '', result: a }
    },
  }
  return {
    runner: runner as unknown as AutomationRunner,
    asked,
    hold: () => {
      let open = () => undefined as void
      gate = new Promise<void>((r) => {
        open = r
      })
      return () => open()
    },
  }
}

function setUp() {
  const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
  add('Months', {
    Client: harbor,
    Month: 'October 2026',
    Revenue: { amount: 41000, currency: 'USD' },
    Costs: { amount: 29500, currency: 'USD' },
  })
  add('Months', {
    Client: harbor,
    Month: 'November 2026',
    Revenue: { amount: 43800, currency: 'USD' },
    Costs: { amount: 30100, currency: 'USD' },
  })
  const report = tabsOn(world, harbor).find((t) => t.key.endsWith('/report'))
  const tab = report?.id ? tabDef(world, report.id) : null
  if (!tab) throw new Error('no Report tab')
  return { harbor, tab }
}

const made = (revenue: number) => ({
  tab: 'made',
  values: {
    revenue: { value: revenue, source: { table: 'months', row: 'r_1', field: 'revenue' } },
    moved: { value: 'Revenue rose.', source: { written: true } },
  },
})

describe('a made tab', () => {
  it('offers the months linked to the row, newest first, and keeps what its maker made', async () => {
    const { harbor, tab } = setUp()
    const v = tabView(world, tab, harbor, {})
    expect(v.state).toBe('none')
    expect(v.choosers[0]).toMatchObject({ key: 'month', picked: 'November 2026' })
    expect(v.choosers[0]?.options).toEqual(['November 2026', 'October 2026'])
    const s = standIn([made(43800)])
    await makeTab(world, s.runner, tab, harbor, v.choice, { user: 'u_1' })
    expect(s.asked[0]).toMatchObject({
      script: 'scripts/report/run.js',
      input: { row: { id: harbor, name: 'Harbor Dental' }, choice: { month: 'November 2026' } },
    })
    const after = tabView(world, tab, harbor, { month: 'November 2026' })
    expect(after.state).toBe('made')
    expect(after.made?.values.revenue).toMatchObject({ value: 43800, source: { field: 'revenue' } })
    expect(after.made?.madeBy).toBe('person:u_1')
    // another month is its own result: not made yet
    expect(tabView(world, tab, harbor, { month: 'October 2026' }).state).toBe('none')
  })

  it('keeps the last result when a refresh fails, and says when and why', async () => {
    const { harbor, tab } = setUp()
    const choice = { month: 'November 2026' }
    await makeTab(world, standIn([made(43800)]).runner, tab, harbor, choice, { user: 'u_1' })
    await makeTab(
      world,
      standIn([new Error('QuickBooks is not connected.')]).runner,
      tab,
      harbor,
      choice,
      {
        user: 'u_1',
      },
    )
    const v = tabView(world, tab, harbor, choice)
    expect(v.state).toBe('failed')
    expect(v.words).toBe('QuickBooks is not connected.')
    expect(v.at).toBeTruthy()
    expect(v.made?.values.revenue?.value).toBe(43800)
    // the next make that works clears it, and the one before is kept as previous
    await makeTab(world, standIn([made(44000)]).runner, tab, harbor, choice, {
      user: null,
      automation: 'Morning reports',
    })
    const again = tabView(world, tab, harbor, choice)
    expect(again.state).toBe('made')
    expect(again.words).toBeNull()
    expect(again.made?.madeBy).toBe('automation:Morning reports')
    const kinds = world.db
      .prepare('SELECT kind FROM tab_results WHERE record_id = ? ORDER BY kind')
      .all(harbor)
    expect(kinds).toEqual([{ kind: 'current' }, { kind: 'previous' }])
  })

  it('says why when its maker cannot make it for this row', async () => {
    const { harbor, tab } = setUp()
    const s = standIn([{ tab: 'cannot', words: 'No December 2026 yet.', step: 'run' }])
    await makeTab(world, s.runner, tab, harbor, { month: 'November 2026' }, { user: 'u_1' })
    expect(tabView(world, tab, harbor, { month: 'November 2026' })).toMatchObject({
      state: 'cannot',
      words: 'No December 2026 yet.',
      step: 'run',
      made: null,
    })
  })

  it('fails in words when its maker hands back nothing to draw', async () => {
    const { harbor, tab } = setUp()
    await makeTab(world, standIn([{ nothing: true }]).runner, tab, harbor, {}, { user: 'u_1' })
    expect(tabView(world, tab, harbor, {}).words).toBe("Report's maker gave back nothing to draw.")
  })

  it('joins a make already under way instead of running a second', async () => {
    const { harbor, tab } = setUp()
    const s = standIn([made(1), made(2)])
    const open = s.hold()
    const one = makeTab(world, s.runner, tab, harbor, {}, { user: 'u_1' })
    const two = makeTab(world, s.runner, tab, harbor, {}, { user: 'u_1' })
    expect(tabView(world, tab, harbor, {}).state).toBe('making')
    open()
    await Promise.all([one, two])
    expect(s.asked).toHaveLength(1)
  })

  it('is read by its page for its row and choice, with its as-of time', async () => {
    const { harbor, tab } = setUp()
    const choice = { month: 'November 2026' }
    await makeTab(world, standIn([made(43800)]).runner, tab, harbor, choice, { user: 'u_1' })
    const ledger = world.shape.modules().find((m) => m.name === 'Ledger')
    if (!ledger) throw new Error('no Ledger')
    const t = pageAnswer(world, ledger, 'tab', { record: harbor, choice }, 'report') as Record<
      string,
      unknown
    >
    expect(t.revenue).toMatchObject({ value: 43800 })
    expect(typeof t.asOf).toBe('string')
    expect(pageAnswer(world, ledger, 'tab', { record: harbor, choice: {} }, 'report')).toBeNull()
  })

  it('goes to the trash with its row and comes back with it', async () => {
    const { harbor, tab } = setUp()
    const choice = { month: 'November 2026' }
    await makeTab(world, standIn([made(43800)]).runner, tab, harbor, choice, { user: 'u_1' })
    world.records.remove(tableId('Clients'), [harbor], said)
    expect(currentOf(world.db, tab.id, harbor, choice)).toBeNull()
    bringBack(world.records, [harbor])
    expect(currentOf(world.db, tab.id, harbor, choice)?.values.revenue?.value).toBe(43800)
  })
})
