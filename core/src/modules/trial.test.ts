// A try runs a module's button or script in a world of its own, on made-up rows, and the firm's
// rows are never written (Kenil, 1 Dec): what it left is said, drafts are only said, and a live
// site read keeps to the firm's own walls.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Module } from '../world/shape/index.ts'
import { World } from '../world/world.ts'
import { automations } from './automations.ts'
import { keep } from './keep.ts'
import { AutomationRunner } from './runs/index.ts'
import { setAskBeforeSites } from './runs/reach.ts'
import { tryModule } from './trial.ts'

let home: string
let world: World
let studio: Module
const ctx = { actor: { kind: 'alpha' as const }, user: 'u_1', turn: '7' }
const who = { user: 'u_1', turn: null }

// a site's page, as a live read would give it
const engine = {
  as() {
    return this
  },
  open: async (url: string) => ({ url, status: 200, title: 'Rates', text: 'Rate: 4%', links: [] }),
} as unknown as BrowserEngine
const live = () => ({ browser: () => engine, runner: new AutomationRunner(world, () => engine) })

const NEXT_MONTH = `export default async (alpha) => {
  const { row } = alpha.input
  const months = await alpha.rows.list('Studio months', { Client: row.id })
  const last = months.map((m) => m.values.Month).sort().at(-1)
  const [y, m] = last.split('-').map(Number)
  const next = m === 12 ? \`\${y + 1}-01-01\` : \`\${y}-\${String(m + 1).padStart(2, '0')}-01\`
  await alpha.rows.land('Studio months', [{ key: \`\${row.id}:\${next}\`, values: { Client: row.id, Month: next } }])
  return { words: 'Added ' + next }
}
`
const BUTTON = `---
name: Add the next month
trigger: { row: Studio clients, button: Add the next month }
steps:
  - name: Add the next month
    does: Adds the month after a client's latest.
    runs: { script: scripts/next-month/run.js }
touches: [Studio months]
effects: []
---
Adds the month after a client's latest.
`
const ROWS = {
  'Studio clients': [{ Name: 'Quarry Labs' }, { Name: 'Fern and Hollow' }],
  'Studio months': [
    { Client: 'Quarry Labs', Month: '2026-11-01' },
    { Client: 'Fern and Hollow', Month: '2026-10-01' },
  ],
}

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-try-test-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  studio = world.shape.makeModule('Studio', ctx)
  const clients = world.shape.makeTable(
    studio.id,
    'Studio clients',
    [{ name: 'Name', kind: 'text' }],
    ctx,
  )
  world.shape.makeTable(
    studio.id,
    'Studio months',
    [
      { name: 'Client', kind: 'relation', relatesTo: clients.id },
      { name: 'Month', kind: 'date' },
    ],
    ctx,
  )
  await keep(world, studio, 'scripts/next-month/run.js', NEXT_MONTH, ctx)
  await keep(world, studio, 'workflows/add-the-next-month.md', BUTTON, ctx)
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const firmRows = () =>
  world.shape.tables(studio.id).reduce((n, t) => n + world.records.count(t.id), 0)

describe('a try', () => {
  it("presses a row's button on a made-up row in a world of its own, and writes none of the firm's rows", async () => {
    const out = await tryModule(
      world,
      studio,
      { automation: 'Add the next month', rows: ROWS, on: 'Fern and Hollow' },
      live(),
      who,
    )
    expect(out.state).toBe('ok')
    expect(out.words).toBe('Add the next month: Added 2026-11-01')
    expect(out.left).toHaveLength(1)
    expect(out.left[0]?.table).toBe('Studio months')
    expect(out.left[0]?.added).toEqual([expect.objectContaining({ Month: '2026-11-01' })])
    expect(firmRows()).toBe(0)
    // nothing of the try reaches the firm's journal: no rows landed there, no removal remembered
    expect(world.lines({ kinds: ['landed', 'wrote', 'removed'] })).toEqual([])
    // only that it worked, for the code it ran, so its automation may go on
    expect(world.lines({ kinds: ['tried'] }).map((l) => l.data)).toEqual([
      { module: studio.id, script: 'scripts/next-month', hash: expect.any(String) },
    ])
    // the button, kept before its try and so waiting paused (rules D15), is on now
    expect(out.switched_on).toEqual(['Add the next month is on: a try of its code passed.'])
    expect(automations(world, studio.id).map((a) => a.state)).toEqual(['on'])
  })

  it('runs a script by its name, and refuses a row that the try did not give', async () => {
    await expect(
      tryModule(
        world,
        studio,
        { automation: 'Add the next month', rows: ROWS, on: 'Nobody' },
        live(),
        who,
      ),
    ).rejects.toThrow(/gives no row Nobody in Studio clients/)
    // an automation is handed only what its own runs are: a try with more proves a run that will
    // not happen (a morning reader tried with a url its file never gives it)
    await expect(
      tryModule(
        world,
        studio,
        { automation: 'Add the next month', rows: ROWS, input: { url: 'https://example.com' } },
        live(),
        who,
      ),
    ).rejects.toThrow(/own runs are never handed url/)
    const out = await tryModule(
      world,
      studio,
      {
        script: 'next-month',
        rows: ROWS,
        input: { row: { id: 'missing', table: 'Studio clients' } },
      },
      live(),
      who,
    )
    expect(out.state).toBe('failed')
    expect(firmRows()).toBe(0)
    // a try that failed notes nothing
    expect(world.lines({ kinds: ['tried'] })).toEqual([])
  })

  it('says what it would draft and sends nothing, and reads a site live under the firm’s walls', async () => {
    await keep(
      world,
      studio,
      'scripts/remind/run.js',
      `export default async (alpha) => {
        const page = await alpha.browser.open('https://rates.example.com/today')
        await alpha.draft.email({ to: 'ann@example.com', subject: 'Your month', body: page.text })
        return { words: 'drafted' }
      }\n`,
      ctx,
    )
    const out = await tryModule(world, studio, { script: 'remind' }, live(), who)
    expect(out.state).toBe('ok')
    expect(out.drafted).toEqual([{ to: 'ann@example.com', subject: 'Your month' }])
    expect(world.cards.waiting()).toEqual([])
    // asking before new sites, a site not on the module's list is not read by a try
    setAskBeforeSites(world, true, ctx)
    const walled = await tryModule(world, studio, { script: 'remind' }, live(), who)
    expect(walled.state).toBe('failed')
    expect(walled.words).toMatch(/rates\.example\.com is not on Studio's list/)
    expect(world.cards.waiting()).toEqual([])
  })
})
