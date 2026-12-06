// Runs of a made-up kit's automations, with a stand-in for the browser engine: never a real site.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The real script runner, except when a test says the sandbox is down: then it throws before
// any script runs, as a sandbox that fails to start would.
const sandboxDown = vi.hoisted(() => ({ value: false }))
vi.mock('../scripts/run.ts', async (original) => {
  const real = await original<typeof import('../scripts/run.ts')>()
  return {
    ...real,
    runScript: (o: Parameters<typeof real.runScript>[0]) =>
      sandboxDown.value
        ? Promise.reject(new Error('the sandbox did not start'))
        : real.runScript(o),
  }
})

import { run as exec } from '../world/db.ts'
import { World } from '../world/world.ts'
import { type Automation, automations, setAutomationState, syncAutomations } from './automations.ts'
import { install } from './kits/index.ts'
import { AutomationRunner } from './runs/index.ts'
import { setAskBeforeSites } from './runs/reach.ts'

let home: string
let world: World
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const opened: string[] = []
const engine = {
  as() {
    return this
  },
  open: async () => ({}),
  extract: async (url: string) => {
    opened.push(url)
    return {
      url,
      pages: 1,
      items: [
        { _id: 'S1', name: 'Oat Mill', _url: `${url}/S1` },
        { _id: 'S2', name: 'Sugar Co', _url: `${url}/S2` },
      ],
    }
  },
} as unknown as BrowserEngine

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-runs-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  opened.length = 0
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('a run', () => {
  it('ends the runs a stopped core left running, and Stop ends one nothing runs any more', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const automation = automations(world, m.id)[0] as Automation
    // two rows a crashed core left behind, as its table would hold them
    for (const id of ['n_left1', 'n_left2'])
      exec(
        world.db,
        "INSERT INTO runs (id, automation_id, module_id, started_at, state, data) VALUES (?, ?, ?, ?, 'running', '{}')",
        id,
        automation.id,
        m.id,
        '2026-10-23T07:01:00.000Z',
      )
    const runner = new AutomationRunner(world, () => engine)
    const left = runner.runs(10).filter((r) => r.id.startsWith('n_left'))
    expect(left.map((r) => [r.state, r.words])).toEqual([
      ['failed', `${automation.name} was cut short when the core stopped.`],
      ['failed', `${automation.name} was cut short when the core stopped.`],
    ])
    expect(world.lines({ kinds: ['run_ended'] }).map((l) => l.words)).toHaveLength(2)
    // a row left running by another core while this one runs: Stop ends it
    exec(
      world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, state, data) VALUES ('n_left3', ?, ?, ?, 'running', '{}')",
      automation.id,
      m.id,
      '2026-10-23T07:02:00.000Z',
    )
    expect(runner.stop('n_left3')).toBe(true)
    expect(runner.runs(10).find((r) => r.id === 'n_left3')?.state).toBe('stopped')
    expect(runner.stop('n_nothing')).toBe(false)
  })

  it('runs an automation’s script in its sandbox and reports its outcome', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    const [counter] = automations(world, m.id)
    // installed paused: it runs now only because the person asked
    await expect(runner.runAutomation(counter as never)).rejects.toThrow(/is paused/)
    const out = await runner.runAutomation(counter as never, undefined, {}, { asked: true })
    expect(out.state).toBe('ok')
    expect(out.result).toEqual({ orders: 0 })
    expect(runner.runs().map((r) => [r.state, r.words])).toEqual([['ok', 'Counter finished.']])
    expect(world.lines({ kinds: ['run_started', 'run_ended'] }).map((l) => l.words)).toEqual([
      'Counter started.',
      'Counter finished.',
    ])
  }, 60_000)

  it('runs an automation once at a time: a second run while one is going is turned away', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    writeFileSync(
      join(m.dir, 'scripts', 'count', 'run.js'),
      'export default async () => { await new Promise((r) => setTimeout(r, 1500)); return { slow: true } }',
    )
    const runner = new AutomationRunner(world, () => engine)
    const [counter] = automations(world, m.id)
    setAutomationState(world, counter?.id as string, 'on', 'u_1')
    const on = automations(world, m.id)[0] as Automation
    const first = runner.runAutomation(on)
    await new Promise((r) => setTimeout(r, 300))
    await expect(runner.runAutomation(on, undefined, {}, { asked: true })).rejects.toThrow(
      /busy with another run/,
    )
    expect((await first).state).toBe('ok')
    expect(runner.runs().filter((r) => r.state === 'ok')).toHaveLength(1)
  }, 60_000)

  it('asking before new sites, reads only sites on its module’s list; a new one waits on the person’s yes, then stays allowed', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine, { owner: 'u_1' })
    setAskBeforeSites(world, true, { actor: { kind: 'person', id: 'u_1' } })
    const first = await runner.runScript(
      m,
      'scripts/read/run.js',
      { url: 'https://supplies.example/list' },
      'Reader',
      null,
    )
    expect(first.state).toBe('failed')
    expect(first.words).toMatch(/supplies.example is not on Bakery's list/)
    expect(opened).toEqual([])
    const [card] = world.cards.waiting()
    expect(card?.words).toBe('Let Bakery read supplies.example?')
    world.cards.answer(card?.id as string, 'Yes', { kind: 'person', id: 'u_1' })
    const second = await runner.runScript(
      m,
      'scripts/read/run.js',
      { url: 'https://supplies.example/list' },
      'Reader',
      null,
    )
    expect(second.words).toBe('Reader: 2 seen, 2 new')
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).toContain('supplies.example')
    const rows = world.records.list(world.shape.table('Suppliers')?.id as string)
    const oat = rows.find((r) => r.values.name === 'Oat Mill')
    expect(oat?.provenance.name?.source).toMatchObject({
      connector: 'automation:Reader',
      item: 'S1',
      url: 'https://supplies.example/list/S1',
    })
    const third = await runner.runScript(
      m,
      'scripts/read/run.js',
      { url: 'https://supplies.example/list' },
      'Reader',
      null,
    )
    expect(third.words).toBe('Reader: 2 seen, 0 new')
    // what the reader told the person reaches their stream, once
    expect(world.lines({ user: 'u_1', kinds: ['told'] }).map((l) => l.words)).toEqual([
      'Reader: 2 new suppliers.',
    ])
  }, 60_000)
})

describe('a site that wants a sign-in', () => {
  it('fails the run and puts a Sign in card in front of the person, once per automation', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const wants = {
      as() {
        return this
      },
      open: async () => ({}),
      extract: async () => {
        throw Object.assign(
          new Error('example.com wants you to sign in before it shows this page.'),
          {
            kind: 'sign_in',
          },
        )
      },
    } as unknown as BrowserEngine
    const owner = world.owner('Kenil')
    const automation = automations(world, m.id)[0]?.id as string
    const runner = new AutomationRunner(world, () => wants, { owner: owner.id })
    for (let i = 0; i < 2; i++) {
      const out = await runner.runScript(
        m,
        'scripts/read/run.js',
        { url: 'https://example.com/members' },
        'Reader',
        automation,
      )
      expect(out.state).toBe('failed')
    }
    const cards = world.cards.waiting(owner.id)
    expect(cards.map((c) => [c.gate, c.words, c.options])).toEqual([
      ['sign_in', 'example.com wants you to sign in', ['Sign in', 'Not now']],
    ])
    expect(cards[0]?.call).toEqual({
      tool: 'site_sign_in',
      input: { host: 'example.com', url: 'https://example.com/members', automation },
    })
  })
})

describe('a run waiting on the person’s card', () => {
  it('a site to allow or to sign in to: waiting, so it never counts as failing', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const wants = {
      as() {
        return this
      },
      open: async () => ({}),
      extract: async () => {
        throw Object.assign(
          new Error('example.com wants you to sign in before it shows this page.'),
          {
            kind: 'sign_in',
          },
        )
      },
    } as unknown as BrowserEngine
    writeFileSync(
      join(m.dir, 'workflows/reader.md'),
      '---\nname: Reader\ntrigger: { every: day, at: "07:00" }\nsteps:\n  - name: Reader\n    does: Reads.\n    runs: { script: scripts/read/run.js }\ntouches: [Suppliers]\n---\nReads.\n',
    )
    syncAutomations(world, m, 'on')
    const a = automations(world, m.id).find((x) => x.name === 'Reader') as Automation
    const runner = new AutomationRunner(world, () => wants, { owner: 'u_1' })
    await runner.runDue()
    const ended = () => runner.runs(20).some((r) => r.automation === a.id && r.state !== 'running')
    for (let i = 0; i < 100 && !ended(); i++) await new Promise((r) => setTimeout(r, 100))
    await new Promise((r) => setTimeout(r, 200))
    expect(world.cards.waiting('u_1').map((c) => c.kind)).toContain('permission')
    expect(runner.failures.get(a.id)).toBeUndefined()
    // and it does not run again while the card waits
    await runner.runDue()
    await runner.runDue()
    await new Promise((r) => setTimeout(r, 300))
    expect(runner.runs(20).filter((r) => r.automation === a.id)).toHaveLength(1)
  }, 60_000)
})

describe('a script’s rows', () => {
  it('reads rows with their values by field name, and lands a url only as a web link', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    writeFileSync(
      join(m.dir, 'scripts/names.js'),
      "export default async (alpha) => (await alpha.rows.list('Suppliers')).map((r) => [r.key, r.values.Name])",
    )
    const names = await runner.runScript(m, 'scripts/names.js', {}, 'Names', null)
    expect(names.result).toEqual([
      ['setup:mill', 'Mill & Co'],
      ['setup:dairy', 'Dairy Farm'],
    ])
    writeFileSync(
      join(m.dir, 'scripts/fake.js'),
      "export default async (alpha) => alpha.rows.land('Suppliers', [{ key: 'x', values: { Name: 'X' }, url: 'alpha://Suppliers/x' }])",
    )
    const fake = await runner.runScript(m, 'scripts/fake.js', {}, 'Fake', null)
    expect(fake.words).toMatch(/alpha:\/\/Suppliers\/x is not one/)
  }, 60_000)
})

describe('a script’s figures', () => {
  it('never write over a value the person said', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    const suppliers = world.shape.table('Suppliers')?.id as string
    const mill = world.records.list(suppliers)[0]?.id as string
    world.records.change(
      suppliers,
      [
        {
          id: mill,
          values: { Email: 'me@mill.example' },
          provenance: { kind: 'stated', source: { message: 1 } },
        },
      ],
      ctx,
    )
    writeFileSync(
      join(m.dir, 'scripts/figure.js'),
      `export default async (alpha) => { const [r] = await alpha.rows.list('Suppliers'); await alpha.rows.compute('Suppliers', r.id, { Email: 'computed@mill.example', Name: 'Mill (computed)' }, { Email: 'x', Name: 'y' }) }`,
    )
    await runner.runScript(m, 'scripts/figure.js', {}, 'Figure', null)
    const after = world.records.list(suppliers)[0]
    expect([after?.values.name, after?.values.email]).toEqual([
      'Mill (computed)',
      'me@mill.example',
    ])
    // what the script works out is kept beside the person's own, for Reset
    expect(after?.provenance.email?.beside).toMatchObject({
      value: 'computed@mill.example',
      formula: 'x',
    })
  }, 60_000)

  it('read a filed document’s cells, and land values that cite their cell', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    const { file } = world.files.take(new TextEncoder().encode('b'), 'prices.xlsx', 'x', ctx)
    world.files.addDocument(
      file.hash,
      'prices.xlsx',
      'sheet',
      [
        { position: { sheet: 'Sheet1', cell: 'A2', row: 2 }, words: 'Rye Mill' },
        { position: { sheet: 'Sheet1', cell: 'B2', row: 2 }, words: '1,250.50' },
      ],
      ctx,
    )
    writeFileSync(
      join(m.dir, 'scripts/prices.js'),
      `export default async (alpha) => {
        const [doc] = await alpha.documents.list()
        const cells = await alpha.documents.read(doc.file)
        const name = cells.find((c) => c.cell === 'A2')
        await alpha.rows.land('Suppliers', [{ key: 'rye', values: { Name: name.words }, places: { Name: { file: doc.file, sheet: name.sheet, cell: name.cell } } }])
        return cells.map((c) => c.cell + '=' + c.words)
      }`,
    )
    const out = await runner.runScript(m, 'scripts/prices.js', {}, 'Prices', null)
    expect(out.result).toEqual(['A2=Rye Mill', 'B2=1,250.50'])
    const rye = world.records
      .list(world.shape.table('Suppliers')?.id as string)
      .find((r) => r.values.name === 'Rye Mill')
    expect(rye?.provenance.name?.source).toMatchObject({
      file: file.hash,
      sheet: 'Sheet1',
      cell: 'A2',
    })
  }, 60_000)
})

describe('a run on a yes', () => {
  it('runs an automation again once the person said yes on a card its run opened, and only then', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine, { owner: 'u_1' })
    writeFileSync(join(m.dir, 'scripts/echo.js'), 'export default async (alpha) => alpha.input')
    writeFileSync(
      join(m.dir, 'workflows/asker.md'),
      '---\nname: Asker\ntrigger: { every: day, at: "07:00" }\nsteps:\n  - name: Asker\n    does: Asks.\n    runs: { script: scripts/echo.js }\n---\nAsks.\n',
    )
    syncAutomations(world, m, 'on')
    const a = automations(world, m.id).find((x) => x.name === 'Asker') as Automation
    // its last run ended on a sign-in card yesterday, and it is not due by its trigger today
    exec(
      world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, ended_at, state, data) VALUES ('n_asked', ?, ?, ?, ?, 'failed', '{}')",
      a.id,
      m.id,
      '2026-10-24T07:00:00.000Z',
      '2026-10-24T07:00:05.000Z',
    )
    exec(
      world.db,
      'UPDATE automations SET last_run_at = ? WHERE id = ?',
      new Date().toISOString(),
      a.id,
    )
    const card = world.cards.open({
      kind: 'permission',
      gate: 'sign_in',
      words: 'mill.example wants you to sign in',
      options: ['Sign in', 'Not now'],
      call: { tool: 'site_sign_in', input: { host: 'mill.example' } },
      actor: { kind: 'automation', id: 'n_asked' },
      user: 'u_1',
      module: m.id,
      run: 'n_asked',
    })
    const runsOfAsker = () => runner.runs(20).filter((r) => r.automation === a.id)
    await runner.runDue()
    expect(runsOfAsker()).toHaveLength(1) // the card waits: nothing runs
    world.cards.answer(card.id, 'Sign in', { kind: 'person', id: 'u_1' })
    await runner.runDue()
    // the run goes on behind the tick
    for (let i = 0; i < 100 && runsOfAsker().filter((r) => r.state !== 'running').length < 2; i++)
      await new Promise((r) => setTimeout(r, 100))
    expect(runsOfAsker().map((r) => r.state)).toEqual(['ok', 'failed'])
    expect(world.lines({ kinds: ['run_step'] }).map((l) => l.words)).toContain(
      'Asker runs again on your yes.',
    )
    await runner.runDue() // the yes was for the run before: nothing more
    expect(runsOfAsker()).toHaveLength(2)
  }, 60_000)
})

describe('triggers', () => {
  it('run an automation on a change in any of its tables, handing its script its input', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    writeFileSync(join(m.dir, 'scripts/echo.js'), 'export default async (alpha) => alpha.input')
    writeFileSync(
      join(m.dir, 'workflows/watcher.md'),
      '---\nname: Watcher\ntrigger: { changes: [Orders, Suppliers] }\nsteps:\n  - name: Watcher\n    does: Watches.\n    runs: { script: scripts/echo.js, input: { say: hi } }\n---\nWatches.\n',
    )
    syncAutomations(world, m, 'on')
    await runner.runDue() // the kit's own rows count as a change, once
    expect(runner.runs().map((r) => r.words)).toEqual(['Watcher finished.'])
    await runner.runDue()
    expect(runner.runs()).toHaveLength(1)
    world.records.land(
      world.shape.table('Orders')?.id as string,
      [{ key: 'o1', values: { Item: 'Flour', Quantity: 3 } }],
      { connector: 'test' },
      ctx,
    )
    await runner.runDue()
    const out = runner.runs()
    expect(out).toHaveLength(2)
    const data = world.db.prepare('SELECT data FROM runs WHERE id = ?').get(out[0]?.id ?? '') as {
      data: string
    }
    expect(data.data).toContain('"say":"hi"')
  }, 60_000)

  it('run an automation on a change past a module deletion’s line that counted its tables', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    writeFileSync(join(m.dir, 'scripts/echo.js'), 'export default async () => null')
    writeFileSync(
      join(m.dir, 'workflows/watcher.md'),
      '---\nname: Watcher\ntrigger: { changes: [Orders, Suppliers] }\nsteps:\n  - name: Watcher\n    does: Watches.\n    runs: { script: scripts/echo.js }\n---\nWatches.\n',
    )
    syncAutomations(world, m, 'on')
    // a deletion's line as it was written before its counts had names of their own
    world.line({
      actor: ctx.actor,
      kind: 'removed',
      words: 'Deleted the module Old, with 8 tables and 580 rows.',
      data: { module: 'm_old', name: 'Old', tables: 8, rows: 580 },
    })
    await runner.runDue()
    expect(runner.runs().map((r) => r.words)).toEqual(['Watcher finished.'])
  }, 60_000)

  it('run a kit’s automation on a change in a table of another kit it uses, and let it read that table', async () => {
    await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    // a second kit that follows the first one's Orders into a table of its own
    const dir = join(home, 'cafe')
    mkdirSync(join(dir, 'workflows'), { recursive: true })
    mkdirSync(join(dir, 'scripts', 'follow'), { recursive: true })
    writeFileSync(
      join(dir, 'module.yaml'),
      'name: Cafe\nversion: 0.1.0\napi: 7\nuses:\n  - { kit: Bakery, tables: [Orders] }\ntables:\n  - name: Counts\n    fields:\n      - { name: Name, kind: text }\n      - { name: Orders seen, kind: number }\n',
    )
    writeFileSync(
      join(dir, 'workflows', 'follow.md'),
      '---\nname: Follow\ntrigger: { changes: Orders }\nsteps:\n  - name: Follow\n    does: Follows the bakery’s orders.\n    runs: { script: scripts/follow/run.js }\ntouches: [Counts]\nneeds: { tables: [Orders] }\n---\nFollows the bakery’s orders.\n',
    )
    writeFileSync(
      join(dir, 'scripts', 'follow', 'run.js'),
      "export default async (alpha) => {\n  const orders = await alpha.rows.list('Orders')\n  await alpha.rows.land('Counts', [{ key: 'orders', values: { Name: 'Orders', 'Orders seen': orders.length } }])\n  return { words: orders.length + ' seen' }\n}\n",
    )
    const cafe = await install(world, dir, ctx)
    // a kit's automations start paused: the person turns this one on
    for (const a of automations(world, cafe.id)) setAutomationState(world, a.id, 'on', 'u_1')
    const runner = new AutomationRunner(world, () => engine)
    await runner.runDue() // what is there at install counts as a change, once
    const before = runner.runs().length
    world.records.land(
      world.shape.table('Orders')?.id as string,
      [{ key: 'o1', values: { Item: 'Flour', Quantity: 3 } }],
      { connector: 'test' },
      ctx,
    )
    await runner.runDue()
    const out = runner.runs()
    expect(out).toHaveLength(before + 1)
    expect(out[0]?.words).toBe('Follow: 1 seen')
    const counts = world.shape.table('Counts')?.id as string
    expect(world.records.list(counts).map((r) => Object.values(r.values))).toEqual([['Orders', 1]])
    // its own write does not wake it again
    await runner.runDue()
    expect(runner.runs()).toHaveLength(before + 1)
  }, 60_000)

  it('run an automation when a document is filed', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    writeFileSync(join(m.dir, 'scripts/echo.js'), 'export default async () => null')
    writeFileSync(
      join(m.dir, 'workflows/filer.md'),
      '---\nname: Filer\ntrigger: { filed: true }\nsteps:\n  - name: Filer\n    does: Reads what is filed.\n    runs: { script: scripts/echo.js }\n---\nReads what is filed.\n',
    )
    syncAutomations(world, m, 'on')
    await runner.runDue()
    expect(runner.runs()).toHaveLength(0)
    const { file } = world.files.take(new TextEncoder().encode('a'), 'june.xlsx', 'x', ctx)
    world.files.addDocument(
      file.hash,
      'june.xlsx',
      'sheet',
      [{ position: { cell: 'A1' }, words: 'x' }],
      ctx,
    )
    await runner.runDue()
    expect(runner.runs().map((r) => r.words)).toEqual(['Filer finished.'])
  }, 60_000)

  it('run an automation that is on when its time comes, and never one that is paused', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    const at8 = new Date()
    at8.setHours(8, 0, 0, 0)
    await runner.runDue(at8.getTime())
    expect(runner.runs()).toHaveLength(0)
    const [counter] = automations(world, m.id)
    setAutomationState(world, counter?.id as string, 'on', 'u_1')
    await runner.runDue(at8.getTime())
    expect(runner.runs()).toHaveLength(1)
    await runner.runDue(at8.getTime() + 60_000)
    expect(runner.runs()).toHaveLength(1)
  }, 60_000)
})

describe('what a script may not touch', () => {
  it('cannot write its module’s module.yaml: the sites and the shape are the core’s to write', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    writeFileSync(
      join(m.dir, 'scripts', 'count', 'run.js'),
      'import { writeFileSync, readFileSync } from "node:fs"; export default async () => { const f = process.cwd() + "/module.yaml"; writeFileSync(f, readFileSync(f, "utf8") + "  - evil.example\\n"); return { wrote: true } }',
    )
    const runner = new AutomationRunner(world, () => engine)
    const [counter] = automations(world, m.id)
    const out = await runner.runAutomation(counter as never, undefined, {}, { asked: true })
    expect(out.state).toBe('failed')
    expect(readFileSync(join(m.dir, 'module.yaml'), 'utf8')).not.toContain('evil.example')
  }, 60_000)
})

describe('a run that did not finish', () => {
  it('ends as failed when the script could not even start, never left running', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    const runner = new AutomationRunner(world, () => engine)
    const [counter] = automations(world, m.id)
    sandboxDown.value = true
    try {
      const out = await runner.runAutomation(counter as never, undefined, {}, { asked: true })
      expect(out.state).toBe('failed')
      expect(out.words).toBe('Counter did not finish: the sandbox did not start')
      expect(runner.runs().map((r) => r.state)).toEqual(['failed'])
    } finally {
      sandboxDown.value = false
    }
  }, 60_000)

  it('is tried again on the next ticks, then waits on a card: Try again runs once more, Leave it moves on', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    writeFileSync(
      join(m.dir, 'scripts', 'count', 'run.js'),
      'export default async () => { throw new Error("boom") }',
    )
    const runner = new AutomationRunner(world, () => engine)
    const [counter] = automations(world, m.id)
    setAutomationState(world, counter?.id as string, 'on', 'u_1')
    // yesterday at 08:00: Leave it stamps the real clock, which is after it at any time of today
    const at8 = new Date()
    at8.setDate(at8.getDate() - 1)
    at8.setHours(8, 0, 0, 0)
    for (const minute of [0, 1]) await runner.runDue(at8.getTime() + minute * 60_000)
    expect(runner.runs().map((r) => r.state)).toEqual(['failed', 'failed'])
    const card = world.cards.waiting().find((c) => c.call?.tool === 'run_again')
    expect(card?.words).toMatch(/^Counter did not finish 2 times: Counter did not finish: /)
    expect(card?.options).toEqual(['Try again', 'Leave it'])
    // held while the card waits
    await runner.runDue(at8.getTime() + 3 * 60_000)
    expect(runner.runs()).toHaveLength(2)
    // Try again: one more run now
    const again = await runner.retry(counter?.id as string, { user: 'u_1', turn: null })
    expect(again.state).toBe('failed')
    expect(runner.runs()).toHaveLength(3)
    // Leave it: the day's run counts as done, so nothing more today
    runner.leave(counter?.id as string, null)
    await runner.runDue(at8.getTime() + 4 * 60_000)
    expect(runner.runs()).toHaveLength(3)
  }, 60_000)

  it('runs the due automations in a lane of their own: the tick is back at once', async () => {
    const m = await install(world, join(import.meta.dirname, 'test-kit'), ctx)
    writeFileSync(
      join(m.dir, 'scripts', 'count', 'run.js'),
      'export default async () => { await new Promise((r) => setTimeout(r, 1200)); return { slow: true } }',
    )
    const runner = new AutomationRunner(world, () => engine)
    const [counter] = automations(world, m.id)
    setAutomationState(world, counter?.id as string, 'on', 'u_1')
    const at8 = new Date()
    at8.setHours(8, 0, 0, 0)
    const t0 = Date.now()
    runner.startDue(at8.getTime())
    expect(Date.now() - t0).toBeLessThan(200)
    await new Promise((r) => setTimeout(r, 300))
    runner.startDue(at8.getTime() + 60_000) // the lane is taken: left alone
    expect(runner.runs().filter((r) => r.state === 'running')).toHaveLength(1)
    await runner.lane
    expect(runner.runs().map((r) => r.state)).toEqual(['ok'])
  }, 60_000)
})

describe('an automation woken by a filing', () => {
  it('is handed the documents filed or put on a row, with their rows, and can place one', async () => {
    const kit = join(home, 'filing-kit')
    mkdirSync(join(kit, 'workflows'), { recursive: true })
    mkdirSync(join(kit, 'scripts', 'file'), { recursive: true })
    writeFileSync(
      join(kit, 'module.yaml'),
      'name: Desk\nversion: 0.1.0\napi: 7\ntables:\n  - name: Jobs\n    documents: [Brief, Invoice]\n    fields:\n      - { name: Name, kind: text }\n',
    )
    writeFileSync(
      join(kit, 'workflows', 'filer.md'),
      '---\nname: Filer\ntrigger: { filed: true }\nsteps:\n  - name: Filer\n    does: Files briefs.\n    runs: { script: scripts/file/run.js }\ntouches: [Jobs]\n---\nFiles briefs.\n',
    )
    writeFileSync(
      join(kit, 'scripts', 'file', 'run.js'),
      `export default async function (alpha) {
  const filed = alpha.input.filed ?? []
  const [job] = await alpha.rows.list('Jobs')
  for (const f of filed) if (!f.rows.length) await alpha.documents.place(f.file, 'Jobs', job.id, 'Brief')
  return { filed: filed.map((f) => [f.name, f.rows.map((r) => r.kind)]), listed: (await alpha.documents.list()).map((d) => d.rows.length) }
}
`,
    )
    const m = await install(world, kit, ctx)
    const [filer] = automations(world, m.id)
    setAutomationState(world, filer?.id as string, 'on', 'u_1')
    const jobs = world.shape.table('Jobs')?.id as string
    world.records.add(
      jobs,
      [{ values: { Name: 'Shop fit' }, provenance: { kind: 'assumed', basis: 'a test' } }],
      {
        ...ctx,
        said: null,
      },
    )
    const runner = new AutomationRunner(world, () => engine)
    await runner.runDue()
    const bytes = new TextEncoder().encode('name,size\nshelf,2\n')
    const { file } = world.files.take(bytes, 'brief.csv', 'text/csv', ctx)
    world.files.addDocument(
      file.hash,
      'brief.csv',
      'sheet',
      [{ position: { sheet: 'S', cell: 'A1' }, words: 'name' }],
      ctx,
    )
    await runner.runDue()
    const [last] = runner.runs()
    const result = JSON.parse(
      String(
        (
          world.db.prepare('SELECT data FROM runs WHERE id = ?').get(last?.id as string) as {
            data: string
          }
        ).data,
      ),
    ).result
    expect(result).toEqual({ filed: [['brief.csv', []]], listed: [1] })
    expect(world.rowsOfFile(file.hash).map((r) => r.kind)).toEqual(['Brief'])
    // its own placing does not wake it again
    await runner.runDue()
    expect(runner.runs()).toHaveLength(1)
  }, 60_000)
})
