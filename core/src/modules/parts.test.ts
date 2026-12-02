// A door for every part (the Module builder redesign, step 2): a module made here gets a tab, what
// it reads through, rules written as text and the kinds of document a table takes, each checked as
// a kit is before it is kept and read in at once; one that would not be right is put back and every
// problem said. A kit someone else keeps asks first (M4); a module's own tests run in worlds of
// their own.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import type { Module, Table } from '../world/shape/index.ts'
import { tabsOn } from '../world/tabs/store.ts'
import { textSpecOf } from '../world/text.ts'
import { World } from '../world/world.ts'
import { history } from './git.ts'
import { keep } from './keep.ts'
import { install } from './kits/index.ts'
import { checkModule, readModule, setPart, testModule } from './parts.ts'

let home: string
let world: World
let books: Module
let suppliers: Table
const ctx = { actor: { kind: 'alpha' as const }, user: 'u_1', turn: '7' }

const PAGE = `<title>Open invoices</title>
<script>alpha.page(async () => { const r = await alpha.row(); return [{ heading: r.values.Name }] })</script>
`
const TAB = {
  key: 'open-invoices',
  title: 'Open invoices',
  table: 'Suppliers',
  page: 'open-invoices',
}

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-parts-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  books = world.shape.makeModule('Books', ctx)
  suppliers = world.shape.makeTable(books.id, 'Suppliers', [{ name: 'Name', kind: 'text' }], ctx)
  world.shape.makeTable(
    books.id,
    'Invoices',
    [
      { name: 'Supplier', kind: 'relation', relatesTo: suppliers.id },
      { name: 'Amount', kind: 'money' },
    ],
    ctx,
  )
  world.records.add(
    suppliers.id,
    [{ values: { Name: 'Valve World' }, provenance: { kind: 'estimated', basis: 'a test' } }],
    ctx,
  )
  await keep(world, books, 'pages/open-invoices.html', PAGE, ctx)
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const yaml = (m: Module) =>
  parse(readFileSync(join(m.dir, 'module.yaml'), 'utf8')) as Record<string, unknown>

describe('the module tool', () => {
  it('sets a tab on every supplier, checked, kept as a commit and read in at once', async () => {
    const said = await setPart(world, books, 'tabs', [TAB], null, ctx)
    expect(said).toBe("Set Books's tabs: Open invoices.")
    expect(yaml(books).tabs).toEqual([expect.objectContaining({ key: 'open-invoices' })])
    const row = world.records.list(suppliers.id)[0]?.id as string
    expect(tabsOn(world, row).map((t) => t.title)).toContain('Open invoices')
    expect((await history(books.dir)).map((c) => c.message)).toContain("Set Books's tabs")
    // shape changes keep it: module.yaml is written again from the tables, its tabs with it
    world.shape.addFields(suppliers.id, [{ name: 'Phone', kind: 'phone' }], ctx)
    expect(yaml(books).tabs).toEqual([expect.objectContaining({ key: 'open-invoices' })])
  })

  it('puts a part back and says every problem when the module would not be right', async () => {
    const before = readFileSync(join(books.dir, 'module.yaml'), 'utf8')
    await expect(
      setPart(
        world,
        books,
        'tabs',
        [{ ...TAB, page: 'missing', when: { field: 'Colour', is: 'red' } }],
        null,
        ctx,
      ),
    ).rejects.toThrow(
      /pages\/missing\.html, which the kit does not have[\s\S]*Colour, which is not one of its fields/,
    )
    expect(readFileSync(join(books.dir, 'module.yaml'), 'utf8')).toBe(before)
    await expect(setPart(world, books, 'tabs', [{ title: 'No key' }], null, ctx)).rejects.toThrow(
      /not its tabs as the kit format says them/,
    )
  })

  it('writes a setup table’s rules as text, and the kinds of document a table takes', async () => {
    const rules = world.shape.makeTable(
      books.id,
      'Approval rules',
      [
        { name: 'Field', kind: 'text' },
        { name: 'Test', kind: 'choice', choices: ['At most', 'At least', 'Alpha judges'] },
        { name: 'Value', kind: 'text' },
        { name: 'Words', kind: 'text' },
      ],
      ctx,
      { setup: true },
    )
    const text = {
      headings: { 'Needs approval': 'Needs approval' },
      measures: 'Invoices',
      field: 'Field',
      test: 'Test',
      value: 'Value',
      judge: 'Alpha judges',
      words: 'Words',
    }
    await expect(setPart(world, books, 'text', text, 'Suppliers', ctx)).rejects.toThrow(
      /only a setup table is written as text/,
    )
    expect(await setPart(world, books, 'text', text, 'Approval rules', ctx)).toMatch(
      /Needs approval/,
    )
    expect(textSpecOf(world.shape.table(rules.id) as Table)?.measures).toBe('Invoices')
    await setPart(world, books, 'documents', ['Invoice', 'Credit note'], 'Invoices', ctx)
    expect(world.shape.table('Invoices')?.documents).toEqual(['Invoice', 'Credit note'])
    expect(checkModule(world, books).problems).toEqual([])
    const read = readModule(world, books)
    expect(read.whose).toMatch(/the firm’s own/)
    expect(
      (read['module.yaml'] as { tables: { name: string; documents?: string[] }[] }).tables.find(
        (t) => t.name === 'Invoices',
      )?.documents,
    ).toEqual(['Invoice', 'Credit note'])
  })

  it('names what it reads of another module made here, and a tab on that module’s table', async () => {
    const jobs = world.shape.makeModule('Jobs', ctx)
    world.shape.makeTable(
      jobs.id,
      'Visits',
      [
        { name: 'Supplier', kind: 'relation', relatesTo: suppliers.id },
        { name: 'Day', kind: 'date' },
      ],
      ctx,
    )
    await keep(world, jobs, 'pages/visits.html', PAGE, ctx)
    await setPart(world, jobs, 'uses', [{ module: 'Books', tables: ['Suppliers'] }], null, ctx)
    await setPart(
      world,
      jobs,
      'tabs',
      [
        {
          key: 'visits',
          title: 'Visits',
          on: { module: 'Books', table: 'Suppliers' },
          linked_by: { table: 'Visits', field: 'Supplier' },
          page: 'visits',
        },
      ],
      null,
      ctx,
    )
    expect(readModule(world, jobs).reads).toEqual([{ module: 'Books', tables: ['Suppliers'] }])
  })

  it('tests a module that reads another which reads it back, both made together', async () => {
    const jobs = world.shape.makeModule('Jobs', ctx)
    world.shape.makeTable(
      jobs.id,
      'Visits',
      [
        { name: 'Supplier', kind: 'relation', relatesTo: suppliers.id },
        { name: 'Day', kind: 'date' },
      ],
      ctx,
    )
    // Books reads Jobs' visits, and Jobs' visits point at Books' suppliers
    await setPart(world, books, 'uses', [{ module: 'Jobs', tables: ['Visits'] }], null, ctx)
    await keep(
      world,
      books,
      'scripts/visits/run.js',
      "export default async (alpha) => { const v = await alpha.rows.list('Visits'); return { words: v.length + ' visits' } }\n",
      ctx,
    )
    await keep(
      world,
      books,
      'tests/visits.yaml',
      "script: scripts/visits/run.js\nrows:\n  Suppliers: [{ Name: Pipe Co }]\n  Visits: [{ Day: '2026-11-03' }, { Day: '2026-11-20' }]\nexpect:\n  words: '2 visits$'\n",
      ctx,
    )
    expect(await testModule(world, books, null)).toEqual({ passed: ['visits'], failed: [] })
  })

  it('asks first in a kit someone else keeps (M4)', async () => {
    const supply = await install(
      world,
      join(import.meta.dirname, '..', 'rules', 'kits', 'supply'),
      ctx,
    )
    await expect(
      setPart(world, supply, 'documents', ['Spec sheet'], 'Parts', ctx),
    ).rejects.toThrow()
    expect(
      world.cards.waiting().some((c) => /the kinds of document Parts takes/.test(c.words)),
    ).toBe(true)
  })

  it('runs the module’s own tests, each in a world of its own', async () => {
    await keep(
      world,
      books,
      'scripts/total/run.js',
      "export default async (alpha) => { const r = await alpha.rows.list('Invoices'); return { words: r.length + ' invoices' } }\n",
      ctx,
    )
    await keep(
      world,
      books,
      'tests/counts.yaml',
      "script: scripts/total/run.js\nrows:\n  Suppliers: [{ Name: Pipe Co }]\n  Invoices: [{ Amount: { amount: 10, currency: GBP } }, { Amount: { amount: 20, currency: GBP } }]\nexpect:\n  words: '2 invoices$'\n",
      ctx,
    )
    await expect(keep(world, books, 'tests/bad.yaml', 'expect: 3\n', ctx)).rejects.toThrow(
      /names no automation or script|not a test as the kit format says one/,
    )
    expect(await testModule(world, books, null)).toEqual({ passed: ['counts'], failed: [] })
    // the firm's own rows are as they were: one supplier, no invoices
    expect(world.records.count(suppliers.id)).toBe(1)
  })
})
