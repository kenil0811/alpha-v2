// The export tool's walls: a file is made only on the person's own words in their own
// conversation, quoted from a message or their answer on a card (never a teammate's ask, a subagent
// or an automation's work); a file to make from lies in the agent's own folder; a sheet reads only a
// read.
// What comes back is the counts and each sheet's first rows, never the rest.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Connector, defineTool, MemorySecrets } from '@alpha/connector-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ConnectorService } from '../../connectors/service.ts'
import { Maker } from '../../made/maker.ts'
import { type User, World } from '../../world/world.ts'
import type { ToolEntry } from '../registry.ts'
import { stepWords } from '../words.ts'
import type { Here, Tooling } from './common.ts'
import { exportTools } from './export.ts'

const ROWS = Array.from({ length: 500 }, (_, i) => ({ Id: String(i + 1), Name: `Item ${i + 1}` }))

const BOOKS = {
  manifest: {
    name: 'books',
    title: 'Books',
    auth: 'path',
    account: { label: 'Company' },
    pace: { perMinute: 6000 },
    business: true,
  },
  guide: 'Made-up books.',
  module: 'Books',
  tables: [],
  tools: {
    items: defineTool({
      description: 'Its items',
      input: {},
      effect: 'read',
      words: () => 'Read the items',
      run: async () => ({ items: ROWS }),
    }),
    pay: defineTool({
      description: 'Pays a bill',
      input: { bill: z.string().optional() },
      effect: 'write',
      words: () => 'Pay a bill',
      run: async () => ({ ok: true }),
    }),
  },
} as unknown as Connector

const MESSAGE = 'Please export every item from the books as Excel.'
let home: string
let world: World
let user: User
let here: Here
let maker: Maker
let tool: ToolEntry

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-export-tool-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  user = world.owner('Kenil')
  const connectors = new ConnectorService(world, {
    secrets: new MemorySecrets(),
    known: [BOOKS],
  })
  world.connections.add('books', 'Harbor Plumbing', null, 'Books', { actor: { kind: 'system' } })
  maker = new Maker(world, connectors)
  here = {
    current: { user, turn: 't1', said: { message: 1, user: user.id }, message: MESSAGE },
    fromSubagent: false,
    touched: new Set<string>(),
    afterTurn: [],
  }
  const tooling = {
    world,
    here,
    connectors,
    hands: { maker },
    ctx: () => ({ actor: { kind: 'alpha' }, user: user.id, turn: 't1', said: null }),
  } as unknown as Tooling
  tool = exportTools(tooling).find((t) => t.name === 'export') as ToolEntry
})
afterEach(async () => {
  await maker.idle()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const ask = async (input: Record<string, unknown>) => {
  const r = await tool.handler(input)
  return r.content.map((c) => ('text' in c ? c.text : '')).join('')
}
const ITEMS = {
  files: [{ name: 'Books', sheets: [{ name: 'Items', connector: 'books', read: 'items' }] }],
  asked_in: 'export every item from the books as Excel',
}

describe('the export tool', () => {
  it('makes the file on the person’s own words, handing back the counts and the first rows', async () => {
    const out = await ask({
      ...ITEMS,
      files: [
        {
          name: 'Books.xlsx',
          sheets: [{ name: 'Items', connector: 'books', read: 'mcp__books__items' }],
        },
      ],
    })
    const r = JSON.parse(out)
    expect(r.made).toBe('Books')
    expect(r.sheets).toEqual([
      expect.objectContaining({ sheet: 'Items', rows: 500, header: ['Id', 'Name'] }),
    ])
    expect(r.sheets[0].first_rows).toHaveLength(3)
    expect(out).not.toContain('Item 4"')
  })

  it('refuses without the person’s words this turn, from a teammate’s ask or a subagent', async () => {
    here.current = { ...here.current, said: null }
    expect(await ask(ITEMS)).toMatch(/only for a person who asks for it/)
    here.current = { ...here.current, said: { message: 1, user: user.id }, ask: 'a1' }
    expect(await ask(ITEMS)).toMatch(/only for a person who asks for it/)
    here.current = { ...here.current, ask: null }
    here.fromSubagent = true
    expect(await ask(ITEMS)).toMatch(/only for a person who asks for it/)
    here.fromSubagent = false
    here.firmOnly = true
    expect(await ask(ITEMS)).toMatch(/only for a person who asks for it/)
  })

  it('refuses words the person did not say', async () => {
    expect(await ask({ ...ITEMS, asked_in: 'send me the payroll' })).toMatch(/must quote/)
  })

  it('takes the person’s answer on a card of their own conversation as their ask, quoted', async () => {
    const answered = { card: 'c1', words: 'All the items, as a Word file' }
    here.current = { ...here.current, said: null, message: null, answered }
    expect(await ask(ITEMS)).toMatch(/must quote/)
    const out = JSON.parse(
      await ask({
        ...ITEMS,
        files: [{ ...ITEMS.files[0], as: 'docx' }],
        asked_in: 'as a Word file',
      }),
    )
    expect(out.made).toBe('Books')
    // a teammate's turn never counts, whatever card it carries
    here.current = { ...here.current, ask: 'a1' }
    expect(await ask({ ...ITEMS, asked_in: 'as a Word file' })).toMatch(/only for a person/)
  })

  it('puts rows in Word as tables, the About first', async () => {
    const files = [{ ...ITEMS.files[0], as: 'docx' }]
    expect(JSON.parse(await ask({ ...ITEMS, files })).made).toBe('Books')
    const made = world.db.prepare('SELECT sheets FROM made_files').get() as { sheets: string }
    expect(JSON.parse(made.sheets)[0]).toMatchObject({
      name: 'Items',
      file: 'Books.docx',
      rows: 500,
    })
  })

  it('reads only a read', async () => {
    const files = [{ name: 'Books', sheets: [{ name: 'Paid', connector: 'books', read: 'pay' }] }]
    expect(await ask({ ...ITEMS, files })).toMatch(/is not a read/)
  })

  it('makes a file only from the agent’s own folder', async () => {
    const files = [{ name: 'Notes', from: '../../../world.sqlite', as: 'same' }]
    expect(await ask({ ...ITEMS, files })).toMatch(/There is no .* in your own folder/)
  })

  it('is a step named by the file it makes', () => {
    const files = [{ name: 'Week summary', from: 'week.md', as: 'pdf' }]
    expect(stepWords('mcp__alpha__export', { files })).toBe('Made the file Week summary')
    expect(stepWords('mcp__alpha__export', { files, zip: 'Books' })).toBe('Made the file Books')
  })
})
