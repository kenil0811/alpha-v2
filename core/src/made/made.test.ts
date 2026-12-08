// Files made from a conversation (Export): rows become sheets with nothing cut (an object in a row
// its dotted columns, a list in a row a sheet of its own carrying its row's Id); the file holds
// every row, its About sheet first; what could not be read is said and the file still made; the
// model is handed only the first rows; Retry makes it again in code; a making cut short says so.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bookBytes, csvBytes, readBack, zipBytes, zipText } from '@alpha/connector-files'
import { type Connector, defineTool, MemorySecrets } from '@alpha/connector-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ConnectorService } from '../connectors/service.ts'
import { type User, World } from '../world/world.ts'
import { Maker } from './maker.ts'
import { tabulate } from './sheets.ts'
import { againOf, made, startMade, stoppedMakings } from './store.ts'

const CUSTOMERS = Array.from({ length: 1200 }, (_, i) => ({
  Id: String(i + 1),
  Name: `Customer ${i + 1}`,
  Address: { City: 'Leeds', PostalCode: `LS${i % 9}` },
}))
const INVOICES = Array.from({ length: 300 }, (_, i) => ({
  Id: `I${i + 1}`,
  Total: 10 * i,
  Line: [
    { Item: 'Pipe', Amount: 4 },
    { Item: 'Valve', Amount: 6 },
  ],
}))

// A made-up business system: its customers, its invoices, and a read that fails.
const LEDGER = {
  manifest: {
    name: 'ledger',
    title: 'Ledger',
    auth: 'path',
    account: { label: 'Company' },
    pace: { perMinute: 6000 },
    business: true,
  },
  guide: 'A made-up ledger.',
  module: 'Ledger',
  tables: [],
  tools: {
    list: defineTool({
      description: 'A list',
      input: { name: z.enum(['Customer', 'Invoice', 'Vendor']) },
      effect: 'read',
      words: () => 'Read a list',
      run: async (_c: unknown, a: { name: string }) => {
        if (a.name === 'Vendor') throw new Error('Ledger did not answer.')
        return a.name === 'Customer' ? CUSTOMERS : { QueryResponse: { Invoice: INVOICES } }
      },
    }),
  },
} as unknown as Connector

let home: string
let world: World
let owner: User
let maker: Maker
let conn: string

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-made-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  owner = world.owner('Kenil')
  const service = new ConnectorService(world, { secrets: new MemorySecrets(), known: [LEDGER] })
  conn = world.connections.add('ledger', 'Harbor Plumbing', null, 'Ledger', {
    actor: { kind: 'system' },
  }).id
  maker = new Maker(world, service)
})
afterEach(async () => {
  await maker.idle()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const sheet = (name: string) => ({ name, connection: conn, read: 'list', input: { name } })
const make = (names: string[], as: 'xlsx' | 'csv' | 'docx' | 'pdf' = 'xlsx') =>
  maker.start({
    madeFor: owner.id,
    agent: null,
    turn: 't1',
    name: 'Ledger export',
    spec: {
      files: [{ name: 'Ledger export', as, sheets: names.map(sheet) }],
      zip: null,
      asked: 'x',
    },
  })

describe('rows into sheets', () => {
  it('makes an object’s parts dotted columns and a list its own sheet with its row’s Id', () => {
    const [own, lines] = tabulate('Invoice', [
      {
        Id: 'I1',
        Customer: { Name: 'Ada', Ref: { value: '7' } },
        Tags: ['a', 'b'],
        Line: [{ Item: 'Pipe' }, { Item: 'Valve' }],
      },
    ])
    expect(own?.header).toEqual(['Id', 'Customer.Name', 'Customer.Ref.value', 'Tags'])
    expect(own?.rows).toEqual([['I1', 'Ada', '7', 'a, b']])
    expect(lines?.name).toBe('Invoice · Line')
    expect(lines?.header).toEqual(['Invoice Id', 'Item'])
    expect(lines?.rows).toEqual([
      ['I1', 'Pipe'],
      ['I1', 'Valve'],
    ])
  })

  it('writes a workbook, a CSV and a zip that read back whole', () => {
    const s = { name: 'Items', header: ['Id'], rows: [['1'], ['2'], ['3']] }
    const about = { name: 'About', header: ['What'], rows: [['x']] }
    expect(readBack(bookBytes([about, s]))).toEqual([
      { file: '', sheet: 'About', rows: 1 },
      { file: '', sheet: 'Items', rows: 3 },
    ])
    const zipped = readBack(
      zipBytes([
        { name: 'A.xlsx', bytes: bookBytes([s]) },
        { name: 'B.csv', bytes: csvBytes(s) },
      ]),
    )
    // in the zip's own order, and nothing else in it
    expect(zipped).toHaveLength(2)
    expect(zipped).toEqual(
      expect.arrayContaining([
        { file: 'A.xlsx', sheet: 'Items', rows: 3 },
        { file: 'B.csv', sheet: 'B', rows: 3 },
      ]),
    )
  })
})

describe('a file made from a conversation', () => {
  it('holds every row, its About sheet first, and hands back only the first rows', async () => {
    const { done } = make(['Customer', 'Invoice'])
    const out = await done
    expect(out.made.state).toBe('made')
    const back = readBack(world.files.bytes(out.made.fileHash as string))
    expect(back.map((s) => [s.sheet, s.rows])).toEqual([
      ['About', expect.any(Number)],
      ['Customer', 1200],
      ['Invoice', 300],
      ['Invoice · Line', 600],
    ])
    expect(out.first.every((f) => f.rows.length <= 3)).toBe(true)
    expect(world.files.madeFor(out.made.fileHash as string)).toBe(owner.id)
  })

  it('says what could not be read, and still makes the file from the rest', async () => {
    const out = await make(['Customer', 'Vendor']).done
    expect(out.made.state).toBe('made')
    expect(out.made.sheets.find((s) => s.name === 'Vendor')?.problem).toBe('Ledger did not answer.')
    const line = world.lines({ kinds: ['exported'] }).at(-1)
    expect(line?.words).toMatch(/1,200 rows.*not read: Vendor/)
  })

  it('makes a CSV when asked', async () => {
    const out = await make(['Customer'], 'csv').done
    const f = world.files.file(out.made.fileHash as string)
    expect(f?.name).toBe('Ledger export.csv')
    expect(
      world.files
        .bytes(f?.hash as string)
        .toString()
        .split('\n').length,
    ).toBe(1201)
  })

  it('makes rows a Word document of tables, the About first, every row in it', async () => {
    const word = await make(['Customer', 'Invoice'], 'docx').done
    expect(word.made.state).toBe('made')
    expect(world.files.file(word.made.fileHash as string)?.name).toBe('Ledger export.docx')
    const xml = zipText(world.files.bytes(word.made.fileHash as string), 'document.xml') ?? ''
    const at = (w: string) => xml.indexOf(w)
    expect(at('About')).toBeGreaterThan(-1)
    expect(at('About')).toBeLessThan(at('>Customer<'))
    expect(at('>Customer<')).toBeLessThan(at('>Invoice · Line<'))
    expect(xml).toContain('Customer 1200')
    expect(xml.match(/<w:tr>|<w:tr /g)?.length).toBeGreaterThan(1200 + 300 + 600)
    expect(word.made.sheets.find((s) => s.name === 'Invoice · Line')?.file).toBe(
      'Ledger export.docx',
    )
  })

  it('says a PDF of rows needs Alpha’s browser where it has none', async () => {
    const out = await make(['Customer'], 'pdf').done
    expect(out.made.state).toBe('failed')
    expect(out.made.problem).toMatch(/no browser here to print with/)
  })

  it('makes it again in code on Retry, as a new making the old one points to', async () => {
    const first = await make(['Vendor']).done
    const again = maker.retry(first.made.id, owner.id)
    await maker.idle()
    expect(againOf(world.db, first.made.id)).toBe(again.id)
    expect(made(world.db, again.id)?.againOf).toBe(first.made.id)
    expect(() => maker.retry(first.made.id, 'someone else')).toThrow('That file is not there.')
  })

  it('says a making cut short by a stop failed, so its line offers Retry', () => {
    const m = startMade(
      world.db,
      {
        madeFor: owner.id,
        agent: null,
        turn: null,
        name: 'X',
        spec: { files: [], zip: null, asked: 'x' },
      },
      null,
    )
    stoppedMakings(world.db)
    expect(made(world.db, m.id)?.state).toBe('failed')
  })
})
