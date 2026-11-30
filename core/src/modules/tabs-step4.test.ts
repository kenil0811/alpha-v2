// Tabs on every row, step 4 (acting, Send later): a page's form reads the fields of the row it is
// drawn for and no other row's; a message about a tab gives the model what the person sees, their
// own unsaved edits included. The maker is a stand-in: tests never call the model.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { aboutLine } from '../api/say-about.ts'
import { pageAnswer, previewRow } from '../pages/pages.ts'
import type { RunReads } from '../world/tabs/reads.ts'
import { World } from '../world/world.ts'
import { install } from './kits/index.ts'
import type { AutomationRunner } from './runs/runner.ts'
import { editTabWords, makeTab, tabDef } from './tabs.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const said = { actor: { kind: 'person' as const, id: 'u_1' } }
let home: string
let world: World

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-tabs-4-'))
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
const ledger = () => {
  const m = world.shape.modules().find((x) => x.name === 'Ledger')
  if (!m) throw new Error('no Ledger')
  return m
}

describe('acting on a tab', () => {
  it('gives a page’s form the fields of its own row, with their kinds and values', () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept', Notes: 'Pays late' })
    const other = add('Clients', { Client: 'Ridgeway Physio', Books: 'Not kept' })
    expect(
      pageAnswer(world, ledger(), 'form', { record: harbor, fields: ['Notes', 'books'] }, 'report'),
    ).toEqual([
      { name: 'Notes', kind: 'text', choices: [], value: 'Pays late' },
      { name: 'Books', kind: 'choice', choices: ['Kept', 'Not kept'], value: 'Kept' },
    ])
    // a row the page is not drawn for: Ridgeway's books are not kept, so Report is not its tab
    expect(() =>
      pageAnswer(world, ledger(), 'form', { record: other, fields: ['Notes'] }, 'report'),
    ).toThrow()
  })

  it('gives a form that adds the fields of a table linking to this row, empty, and no other', () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    expect(
      pageAnswer(
        world,
        ledger(),
        'form',
        { record: harbor, adds: 'Months', fields: ['Month'] },
        'report',
      ),
    ).toEqual([{ name: 'Month', kind: 'text', choices: [], value: null }])
    // Clients does not link to Clients
    expect(() =>
      pageAnswer(
        world,
        ledger(),
        'form',
        { record: harbor, adds: 'Clients', fields: ['Notes'] },
        'report',
      ),
    ).toThrow(/does not link/)
  })

  it('previews a tab’s page on a row it shows on, or the one named', () => {
    add('Clients', { Client: 'Ridgeway Physio', Books: 'Not kept' })
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    expect(previewRow(world, ledger(), 'report')).toBe(harbor)
    expect(previewRow(world, ledger(), 'report', 'Harbor Dental')).toBe(harbor)
    expect(() => previewRow(world, ledger(), 'report', 'Ridgeway Physio')).toThrow(/not drawn for/)
  })

  it('tells the model what a tab shows, with the person’s own edits, when asked about it', async () => {
    const harbor = add('Clients', { Client: 'Harbor Dental', Books: 'Kept' })
    const t = world.db.prepare("SELECT id FROM tabs WHERE key = 'overview'").get() as { id: string }
    const tab = tabDef(world, t.id)
    if (!tab) throw new Error('no tab')
    const runner = {
      world,
      reads: new Map<string, RunReads>(),
      async runScript(
        _m: unknown,
        _s: string,
        _i: unknown,
        _l: string,
        _a: unknown,
        _w: unknown,
        runId: string,
      ) {
        return {
          id: runId,
          state: 'ok',
          words: '',
          result: {
            tab: 'made',
            values: { line: { value: 'Steady.', source: { written: true } } },
          },
        }
      },
    } as unknown as AutomationRunner
    await makeTab(world, runner, tab, harbor, {}, { user: 'u_1' })
    editTabWords(world, tab, harbor, {
      choice: {},
      from: null,
      key: 'line',
      value: 'Calm.',
      user: 'u_1',
    })
    const about = { kind: 'tab' as const, row: harbor, tab: t.id }
    expect(aboutLine(world, about, 'u_1')).toMatch(
      /the Overview tab on the row Client Harbor Dental, Books Kept in Clients/,
    )
    expect(aboutLine(world, about, 'u_1')).toMatch(/"line":\{"value":"Calm\."/)
    expect(aboutLine(world, about, 'u_2')).toMatch(/"line":\{"value":"Steady\."/)
    expect(() => aboutLine(world, { ...about, tab: 'tb_none' }, 'u_1')).toThrow(/not on this row/)
  })
})
