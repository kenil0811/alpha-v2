// Tabs on every row, step 3: what a maker read kept with what it made, so a change to it says so
// (call 27); an automation that makes a tab row by row, skipping rows that did not change and
// carrying on past its minutes (calls 26, 29, G6); saved versions, with words edited and figures
// never (calls 38 to 42), drawn as they were saved. The maker is a stand-in: tests never call the
// model.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { pageAnswer } from '../pages/pages.ts'
import type { RunReads } from '../world/tabs/reads.ts'
import { deleteVersion, drawingOf, shownValues, versionsOf } from '../world/tabs/results.ts'
import { syncTabs, tabsOn } from '../world/tabs/store.ts'
import { World } from '../world/world.ts'
import { automations } from './automations.ts'
import { install } from './kits/index.ts'
import { makeTabs } from './runs/makes.ts'
import type { AutomationRunner } from './runs/runner.ts'
import { editTabWords, makeTab, saveTabVersion, tabDef, tabValue, tabView } from './tabs.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const said = { actor: { kind: 'person' as const, id: 'u_1' } }
let home: string
let world: World

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-tabs-3-'))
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
const usd = (amount: number) => ({ amount, currency: 'USD' })

// a maker that reads the row's months by what they hold, as the fixture's does, and hands back a
// line, or what the test gives; it can take time, as a real one does
function standIn(opts: { slow?: number; result?: unknown } = {}) {
  let runs = 0
  const runner = {
    world,
    owner: null,
    notify: () => undefined,
    reads: new Map<string, RunReads>(),
    async runScript(
      _m: unknown,
      _s: string,
      input: { row: { id: string; name: string } },
      _l: string,
      _a: unknown,
      _w: unknown,
      runId: string,
    ) {
      runs++
      runner.reads
        .get(runId)
        ?.reads.push({ table: tableId('Months'), match: { client: input.row.id } })
      if (opts.slow) await new Promise((r) => setTimeout(r, opts.slow))
      const result = opts.result ?? {
        tab: 'made',
        values: {
          line: { value: `${input.row.name} is steady.`, source: { written: true } },
          revenue: { value: usd(1), source: { table: 'months', row: 'r_1', field: 'revenue' } },
        },
      }
      return { id: runId, state: 'ok', words: '', result }
    },
  }
  return { runner: runner as unknown as AutomationRunner, runs: () => runs }
}

function clients(names: string[]) {
  return names.map((n) => {
    const id = add('Clients', { Client: n, Books: 'Kept' })
    const month = add('Months', {
      Client: id,
      Month: 'October 2026',
      Revenue: usd(40000),
      Costs: usd(30000),
    })
    return { id, month }
  })
}
const tab = (key: string) => {
  const t = world.db.prepare('SELECT id FROM tabs WHERE key = ?').get(key) as { id: string }
  return tabDef(world, t.id) as NonNullable<ReturnType<typeof tabDef>>
}
const overview = () => automations(world).find((a) => a.name === 'Make the overview')
const changeRevenue = (row: string, amount: number) =>
  world.records.change(
    tableId('Months'),
    [
      {
        id: row,
        values: { Revenue: usd(amount) },
        provenance: { kind: 'estimated', basis: 'a test' },
      },
    ],
    said,
  )

describe('what a made tab read', () => {
  it('says its figures changed when what it read changed, and not for another row', async () => {
    const [harbor, ridgeway] = clients(['Harbor Dental', 'Ridgeway Physio'])
    if (!harbor || !ridgeway) throw new Error('no clients')
    const t = tab('overview')
    await makeTab(world, standIn().runner, t, harbor.id, {}, { user: 'u_1' })
    expect(tabView(world, t, harbor.id, {}).changed).toBe(false)
    changeRevenue(ridgeway.month, 41500)
    expect(tabView(world, t, harbor.id, {}).changed).toBe(false)
    changeRevenue(harbor.month, 41500)
    expect(tabView(world, t, harbor.id, {}).changed).toBe(true)
  })
})

describe('an automation that makes a tab', () => {
  it('makes every row, then only the rows whose months changed, and says so', async () => {
    const [, ridgeway] = clients(['Harbor Dental', 'Ridgeway Physio', 'Lakeside Vets'])
    if (!ridgeway) throw new Error('no clients')
    const a = overview()
    const m = world.shape.modules().find((x) => x.name === 'Ledger')
    if (!a || !m) throw new Error('no automation')
    const s = standIn()
    const first = await makeTabs(s.runner, a, m, { tab: 'overview' }, 10)
    expect(first.words).toBe('Make the overview: made 3 of 3 Overview tabs.')
    changeRevenue(ridgeway.month, 41500)
    const next = await makeTabs(s.runner, a, m, { tab: 'overview' }, 10)
    expect(next.words).toBe('Make the overview: made 1 of 3 Overview tabs; 2 had not changed.')
    expect(s.runs()).toBe(4)
    const told = world.lines({ kinds: ['told'] }).map((l) => l.words)
    expect(told).toContain('Make the overview: Made 1 of 3 Overview tabs; 2 had not changed.')
  })

  it('stops at its minutes, says how far it got, and carries on from there next time', async () => {
    clients(['Harbor Dental', 'Ridgeway Physio', 'Lakeside Vets'])
    const m = world.shape.modules().find((x) => x.name === 'Ledger')
    if (!m) throw new Error('no module')
    const s = standIn({ slow: 30 })
    const first = await makeTabs(s.runner, overview() as never, m, { tab: 'overview' }, 0.0003)
    expect(first.words).toMatch(/^Make the overview: made 1 of 3 Overview tabs; stopped at/)
    const next = await makeTabs(s.runner, overview() as never, m, { tab: 'overview' }, 10)
    // the two not made yet, then the first, which had not changed
    expect(next.words).toBe('Make the overview: made 2 of 3 Overview tabs; 1 had not changed.')
  })
})

describe('saved versions', () => {
  it('keeps what the tab shows under a name, with its words edited and its page as it was', async () => {
    const [harbor] = clients(['Harbor Dental'])
    if (!harbor) throw new Error('no client')
    const t = tab('overview')
    await makeTab(world, standIn().runner, t, harbor.id, {}, { user: 'u_1' })
    const id = saveTabVersion(world, t, harbor.id, {
      choice: {},
      from: null,
      name: 'October, sent to Harbor Dental',
      words: { line: 'Harbor Dental had a steady October.' },
      by: 'person:u_1',
    })
    const v = tabView(world, t, harbor.id, {}, id)
    expect(v.showing).toBe(id)
    expect(v.made?.values.line).toEqual({
      value: 'Harbor Dental had a steady October.',
      source: { written: true },
      edited: { by: 'person:u_1', was: 'Harbor Dental is steady.' },
    })
    expect(v.versions).toEqual([
      expect.objectContaining({ id, name: 'October, sent to Harbor Dental', origin: 'edited' }),
    ])
    // the current result is as its maker made it
    expect(tabView(world, t, harbor.id, {}).made?.values.line?.value).toBe(
      'Harbor Dental is steady.',
    )
    // its page, kept, and read for the version
    expect(drawingOf(world.db, id)).toContain('alpha.tab()')
    const ledger = world.shape.modules().find((x) => x.name === 'Ledger')
    if (!ledger) throw new Error('no Ledger')
    const read = pageAnswer(world, ledger, 'tab', { record: harbor.id, version: id }, 'overview')
    expect(read).toMatchObject({ line: { value: 'Harbor Dental had a steady October.' } })
  })

  it('changes a figure in its version alone, never on the rows it came from', async () => {
    const [harbor] = clients(['Harbor Dental'])
    if (!harbor) throw new Error('no client')
    const t = tab('overview')
    await makeTab(world, standIn().runner, t, harbor.id, {}, { user: 'u_1' })
    const save = (words: Record<string, string>) =>
      saveTabVersion(world, t, harbor.id, {
        choice: {},
        from: null,
        name: 'A',
        words,
        by: 'person:u_1',
      })
    const id = save({ revenue: '$50,000' })
    expect(tabView(world, t, harbor.id, {}, id).made?.values.revenue).toMatchObject({
      value: usd(50000),
      edited: { by: 'person:u_1', was: usd(1) },
    })
    // the row it came from, and the current result, are as they were
    expect(world.records.get(harbor.month)?.record.values.revenue).toEqual(usd(40000))
    expect(tabView(world, t, harbor.id, {}).made?.values.revenue?.value).toEqual(usd(1))
    expect(() => save({ revenue: 'about right' })).toThrow(/not a number/)
    expect(() =>
      saveTabVersion(world, t, harbor.id, {
        choice: {},
        from: null,
        name: ' ',
        words: {},
        by: 'p',
      }),
    ).toThrow(/needs a name/)
  })

  it('outlives a tab its kit drops, kept with its row', async () => {
    const [harbor] = clients(['Harbor Dental'])
    if (!harbor) throw new Error('no client')
    const t = tab('overview')
    await makeTab(world, standIn().runner, t, harbor.id, {}, { user: 'u_1' })
    saveTabVersion(world, t, harbor.id, { choice: {}, from: null, name: 'A', words: {}, by: 'p' })
    const ledger = world.shape.modules().find((x) => x.name === 'Ledger')
    if (!ledger) throw new Error('no Ledger')
    world.db.prepare("UPDATE tabs SET key = 'gone' WHERE id = ?").run(t.id) // so the sync drops it
    syncTabs(world, ledger)
    expect(tabsOn(world, harbor.id).map((x) => x.id)).not.toContain(t.id)
    const kept = world.db.prepare('SELECT kind FROM tab_results WHERE tab_id = ?').all(t.id) as {
      kind: string
    }[]
    expect(kept).toEqual([{ kind: 'saved' }])
    expect(versionsOf(world.db, t.id, harbor.id, {})).toHaveLength(1)
  })
})

describe('where a value came from, and words edited in place', () => {
  it('works a sum out again from its rows, whatever the maker said, and lists them', async () => {
    const [harbor] = clients(['Harbor Dental'])
    if (!harbor) throw new Error('no client')
    const second = add('Months', {
      Client: harbor.id,
      Month: 'November 2026',
      Revenue: usd(2500),
      Costs: usd(1),
    })
    const t = tab('overview')
    const rows = [harbor.month, second].map((row) => ({ table: 'Months', row }))
    const s = standIn({
      result: {
        tab: 'made',
        values: { revenue: { value: usd(1), source: { rows, field: 'revenue', how: 'sum' } } },
      },
    })
    await makeTab(world, s.runner, t, harbor.id, {}, { user: 'u_1' })
    const v = tabValue(world, t, harbor.id, {}, null, 'revenue', 'u_1')
    expect(v.value.value).toEqual(usd(42500))
    expect(v.source).toMatchObject({ kind: 'rows', how: 'sum', field: 'Revenue', table: 'Months' })
    expect((v.source as { rows: { value: unknown }[] }).rows.map((r) => r.value)).toEqual([
      usd(40000),
      usd(2500),
    ])
  })

  it('keeps words edited in place as the person’s draft, shown to them alone, until saved', async () => {
    const [harbor] = clients(['Harbor Dental'])
    if (!harbor) throw new Error('no client')
    const t = tab('overview')
    await makeTab(world, standIn().runner, t, harbor.id, {}, { user: 'u_1' })
    editTabWords(world, t, harbor.id, {
      choice: {},
      from: null,
      key: 'line',
      value: 'Steady.',
      user: 'u_1',
    })
    expect(tabView(world, t, harbor.id, {}, null, 'u_1').draft?.keys).toEqual(['line'])
    expect(tabView(world, t, harbor.id, {}, null, 'u_2').draft).toBeNull()
    expect(shownValues(world.db, t.id, harbor.id, {}, null, 'u_1')?.line?.value).toBe('Steady.')
    expect(shownValues(world.db, t.id, harbor.id, {}, null, 'u_2')?.line?.value).toBe(
      'Harbor Dental is steady.',
    )
    // a figure too, in the draft alone
    editTabWords(world, t, harbor.id, {
      choice: {},
      from: null,
      key: 'revenue',
      value: '$2',
      user: 'u_1',
    })
    const id = saveTabVersion(world, t, harbor.id, {
      choice: {},
      from: null,
      name: 'Steady',
      words: {},
      by: 'person:u_1',
    })
    expect(tabView(world, t, harbor.id, {}, id, 'u_1')).toMatchObject({
      draft: null,
      made: { values: { line: { value: 'Steady.' }, revenue: { value: usd(2) } } },
      versions: [{ name: 'Steady', origin: 'edited', by: 'you' }],
    })
    expect(tabValue(world, t, harbor.id, {}, id, 'line', 'u_1')).toMatchObject({
      source: { kind: 'written' },
      edited: { by: 'you', was: 'Harbor Dental is steady.' },
    })
    // edited again and saved: the same version, under its own name, holding the new words
    editTabWords(world, t, harbor.id, {
      choice: {},
      from: id,
      key: 'line',
      value: 'Steadier.',
      user: 'u_1',
    })
    expect(
      saveTabVersion(world, t, harbor.id, {
        choice: {},
        from: id,
        name: '',
        words: {},
        by: 'person:u_1',
      }),
    ).toBe(id)
    expect(tabView(world, t, harbor.id, {}, id, 'u_1')).toMatchObject({
      draft: null,
      made: { values: { line: { value: 'Steadier.' }, revenue: { value: usd(2) } } },
      versions: [{ id, name: 'Steady' }],
    })
    // deleted for good, with its page's copy
    expect(deleteVersion(world.db, t.id, harbor.id, id)).toBe('Steady')
    expect(tabView(world, t, harbor.id, {}, null, 'u_1').versions).toEqual([])
    expect(drawingOf(world.db, id)).toBeNull()
    expect(world.db.prepare('SELECT COUNT(*) AS n FROM tab_drawings').get()).toEqual({ n: 0 })
  })
})
