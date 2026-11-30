// Tabs on every row, step 1: a module's tabs read from its module.yaml, shown only on the rows they
// are about (calls 35-37), and gone with their module. On the made-up kits the tabs journeys use
// (journeys/fixtures/kits): Ledger's Report on a client whose books the firm keeps, and Pipeline's
// Deals on a Ledger client a deal names.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { install, update } from '../../modules/kits/index.ts'
import { deleteModule } from '../../modules/remove.ts'
import { pageAnswer, pagesFor } from '../../pages/pages.ts'
import { World } from '../world.ts'
import { syncAllTabs, tabsOn } from './store.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', '..', 'journeys', 'fixtures', 'kits')
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const said = { actor: { kind: 'person' as const, id: 'u_1' } }
let home: string
let world: World

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-tabs-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  await install(world, join(KITS, 'ledger-tabs'), ctx)
  await install(world, join(KITS, 'pipeline-tabs'), ctx)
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
const titles = (row: string) => tabsOn(world, row).map((t) => t.title)

describe('tabs on a row', () => {
  it('shows a module’s tab on its own rows unless its condition says not', () => {
    const kept = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    const notKept = add('Clients', { Client: 'Ridgeway Physio', Books: 'Not kept' })
    expect(titles(kept)).toEqual(['Report', 'Overview'])
    expect(titles(notKept)).toEqual(['Overview'])
    expect(tabsOn(world, kept)[0]).toMatchObject({ group: 'Books', page: 'report' })
    // a page a tab draws is drawn for the tab's rows, never one of its module's own tabs (M1)
    const ledger = world.shape.modules().find((m) => m.name === 'Ledger')
    if (!ledger) throw new Error('no Ledger')
    expect(pagesFor(world, ledger).every((p) => p.record === tableId('Clients'))).toBe(true)
  })

  it('shows another module’s tab only on the rows its own rows link to', () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    const ridgeway = add('Clients', { Client: 'Ridgeway Physio', Books: 'Kept' })
    const deal = add('Deals', { Deal: 'Payroll set-up', Client: harbor })
    expect(titles(harbor)).toContain('Deals')
    expect(titles(ridgeway)).not.toContain('Deals')
    // another module's tab with no group of its own goes under that module's name
    expect(tabsOn(world, harbor).find((t) => t.title === 'Deals')?.group).toBe('Pipeline')
    // the tab follows the data: its only deal gone, so is the tab
    world.records.remove(tableId('Deals'), [deal], said)
    expect(titles(harbor)).not.toContain('Deals')
  })

  it('lets a tab’s page read its own row, with names and what links to it, and no other', () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    const other = add('Clients', { Client: 'Ridgeway Physio', Books: 'Kept' })
    add('Deals', { Deal: 'Payroll set-up', Client: harbor })
    const pipeline = world.shape.modules().find((m) => m.name === 'Pipeline')
    if (!pipeline) throw new Error('no Pipeline')
    const row = pageAnswer(world, pipeline, 'row', { record: harbor }, 'deals') as {
      name: string
      links: Record<string, { name: string; values: Record<string, unknown> }[]>
    }
    expect(row.name).toBe('Harbor Dental')
    expect(row.links.Deals?.[0]?.values.client).toBe('Harbor Dental') // a relation by its name
    // a row the page is not drawn for: Ridgeway has no deal, so Deals is not its tab
    expect(() => pageAnswer(world, pipeline, 'row', { record: other }, 'deals')).toThrow()
  })

  it('takes a module’s tabs away with it, from every table they sat on', async () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    add('Deals', { Deal: 'Payroll set-up', Client: harbor })
    const pipeline = world.shape.modules().find((m) => m.name === 'Pipeline')
    if (!pipeline) throw new Error('no Pipeline')
    await deleteModule(world, pipeline.id, false, ctx)
    expect(titles(harbor)).toEqual(['Report', 'Overview'])
    expect(world.db.prepare('SELECT COUNT(*) AS n FROM tabs').get()).toEqual({ n: 2 })
  })

  it('takes the tabs a kit update brings, with their choosers', async () => {
    const ledger = world.shape.modules().find((m) => m.name === 'Ledger')
    if (!ledger) throw new Error('no Ledger')
    // a Ledger from before its tabs: module.yaml is not one of a kit's files on update
    const file = join(ledger.dir, 'module.yaml')
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\ntabs:[\s\S]*$/, '\n'))
    world.db.prepare('DELETE FROM tabs WHERE module_id = ?').run(ledger.id)
    await update(world, 'Ledger', join(KITS, 'ledger-tabs-2'), ctx)
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    expect(titles(harbor)).toEqual(['Report', 'Overview'])
    const row = world.db.prepare("SELECT choosers FROM tabs WHERE key = 'report'").get() as {
      choosers: string
    }
    expect(JSON.parse(row.choosers)[0]).toMatchObject({ key: 'month', field: 'Months.Month' })
  })

  it('reads every module’s tabs again at start, as listed', () => {
    world.db.prepare('DELETE FROM tabs').run()
    expect(syncAllTabs(world)).toEqual([])
    expect(world.db.prepare('SELECT COUNT(*) AS n FROM tabs').get()).toEqual({ n: 3 })
  })
})
