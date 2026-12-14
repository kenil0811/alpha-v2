// The walls an automation's file sets: what it touches, what it may
// read, the effects it may have, what it needs, and its budget, each enforced where the call
// lands and said in the run.
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { checkKit } from '@alpha/kit-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { dayOf } from '../world/day.ts'
import { World } from '../world/world.ts'
import { automations, setAutomationState } from './automations.ts'
import { install } from './kits/index.ts'
import { AutomationRunner } from './runs/index.ts'

const KIT = join(import.meta.dirname, 'test-kit')
let home: string
let world: World
const ctx = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
const engine = {
  open: async () => ({}),
  extract: async (url: string) => ({ url, pages: 1, items: [{ _id: 'S1', name: 'Oat Mill' }] }),
} as unknown as BrowserEngine

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-walls-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

// The test kit with one more automation and its script.
async function kitWith(front: string, script: string, more = '') {
  const dir = join(home, 'kit')
  cpSync(KIT, dir, { recursive: true })
  mkdirSync(join(dir, 'scripts', 'walled'), { recursive: true })
  writeFileSync(join(dir, 'scripts', 'walled', 'run.js'), script)
  writeFileSync(
    join(dir, 'workflows', 'walled.md'),
    `---\nname: Walled\n${front}\nsteps:\n  - name: Walled\n    does: Does what the walls are tried on.\n    runs: { script: scripts/walled/run.js }${more}\n---\nA made-up workflow for the walls.\n`,
  )
  const m = await install(world, dir, ctx)
  const automation = automations(world, m.id).find((a) => a.name === 'Walled')
  if (!automation) throw new Error('no automation')
  return { m, automation, runner: new AutomationRunner(world, () => engine, { owner: 'u_1' }) }
}

describe('the walls of an automation', () => {
  it('refuses a landing in a table it does not touch, and says so in the run', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]',
      "export default async (alpha) => alpha.rows.land('Suppliers', [{ key: 's', values: { Name: 'X' } }])",
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.state).toBe('failed')
    expect(out.words).toMatch(/Walled does not touch Suppliers: its file says touches: \[orders\]/)
    expect(world.lines({ kinds: ['run_step'] }).some((l) => /^Refused: /.test(l.words))).toBe(true)
  }, 60_000)

  it('writes its module’s own tables when its file names none', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }',
      "export default async (alpha) => alpha.rows.land('Suppliers', [{ key: 's', values: { Name: 'X' } }])",
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.state).toBe('ok')
    const rows = world.records.list(world.shape.table('Suppliers')?.id as string)
    expect(rows.some((r) => r.values.name === 'X')).toBe(true)
  }, 60_000)

  it('refuses a read of a table that is neither its module’s nor one its kit uses', async () => {
    const other = world.shape.makeModule('Elsewhere', { actor: { kind: 'alpha' } })
    world.shape.makeTable(other.id, 'Secrets', [{ name: 'Name', kind: 'text' }], {
      actor: { kind: 'alpha' },
    })
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]',
      "export default async (alpha) => alpha.rows.list('Secrets')",
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.words).toMatch(/may not read Secrets/)
  }, 60_000)

  it('walls a try of a script from the chat to its module, and keeps a write inside the module whatever the file says', async () => {
    const other = world.shape.makeModule('Elsewhere', { actor: { kind: 'alpha' } })
    world.shape.makeTable(other.id, 'Secrets', [{ name: 'Name', kind: 'text' }], {
      actor: { kind: 'alpha' },
    })
    // the kit check refuses a file that touches another module's table; one edited after the
    // install to say so (the file is read again at each run) is refused at the write
    const { m, automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]',
      "export default async (alpha) => alpha.rows.land('Secrets', [{ key: 's', values: { Name: 'X' } }])",
    )
    writeFileSync(
      join(m.dir, 'workflows', 'walled.md'),
      '---\nname: Walled\ntrigger: { every: day }\nsteps:\n  - name: Walled\n    does: Edited.\n    runs: { script: scripts/walled/run.js }\ntouches: [Secrets]\n---\nEdited.\n',
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.words).toMatch(/Secrets is not one of Bakery's tables/)
    // a try has no file: its module is its wall
    const tried = await runner.runScript(m, 'scripts/walled/run.js', {}, 'A try of walled', null)
    expect(tried.words).toMatch(/A try of walled may write only Bakery's own tables, not Secrets/)
    // a try of a reader keeps its reach: the walls refuse nothing of it (a site waits on a card
    // as ever), and it lands in the module's own table
    const reached = await runner.runScript(m, 'scripts/read/run.js', {}, 'A try of read', null)
    expect(reached.words).not.toMatch(/may write only|may not read/)
  }, 90_000)

  it('refuses an effect its file does not name, before any card; an older file that names none is allowed', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Suppliers]\neffects: []',
      "export default async (alpha) => alpha.browser.extract('https://supplies.example/list', { list: '.item' })",
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.words).toMatch(/may not browser.extract: its file names no such effect/)
    expect(world.cards.waiting().filter((c) => c.kind === 'permission')).toHaveLength(0)
    world.close()
    world = await World.open(join(home, 'tenants', 't_two'))
    const older = await kitWith(
      'trigger: { every: day }\ntouches: [Suppliers]',
      "export default async (alpha) => alpha.browser.extract('https://supplies.example/list', { list: '.item' })",
    )
    const out2 = await older.runner.runAutomation(older.automation, undefined, {}, { asked: true })
    expect(out2.words).not.toMatch(/no such effect/)
  }, 90_000)

  it('stops a run past the minutes of its budget, and says so', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]\nbudget: { minutes: 0.002 }',
      'export default async () => { await new Promise((r) => setTimeout(r, 3000)); return { words: "slept" } }',
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.state).toBe('stopped')
    expect(out.words).toMatch(/stopped at 0.002 minutes, its budget/)
  }, 60_000)

  it('skips a run past the runs of its budget for the day, saying so once', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: hour }\ntouches: [Orders]\nbudget: { runs: 1 }',
      'export default async () => ({ words: "ran" })',
    )
    setAutomationState(world, automation.id, 'on', 'u_1')
    const t0 = Date.now()
    await runner.runDue(t0)
    await runner.runDue(t0 + 2 * 3_600_000)
    await runner.runDue(t0 + 3 * 3_600_000)
    expect(runner.runs().filter((r) => r.automation === automation.id)).toHaveLength(1)
    const said = world
      .lines({ kinds: ['run_step'] })
      .filter((l) => /its budget; it runs again tomorrow/.test(l.words))
    expect(said).toHaveLength(1)
  }, 60_000)

  it('does not run when what it needs is not there, and says what', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]\nneeds: { connectors: [gmail] }',
      'export default async () => ({ words: "ran" })',
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect(out.state).toBe('failed')
    expect(out.words).toBe('Walled did not run: it needs gmail connected.')
  }, 60_000)

  it('refuses a kit whose code takes a time zone of its own; UTC, to word a date, is none', async () => {
    const at = (zone: string) =>
      `export default async () => ({ words: new Intl.DateTimeFormat('en-CA', { timeZone: '${zone}' }).format(0) })`
    await kitWith('trigger: { every: day }', at('UTC'))
    const said = () => checkKit(join(home, 'kit')).filter((p) => /time zone/.test(p))
    expect(said()).toEqual([])
    writeFileSync(join(home, 'kit', 'scripts', 'walled', 'run.js'), at('Asia/Kolkata'))
    expect(said()).toEqual([
      expect.stringMatching(/walled\/run\.js takes a time zone .*Kolkata.*alpha\.today/),
    ])
  }, 60_000)

  it('counts a start that did nothing for lack of what it needs as none of its day’s runs', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]\nneeds: { connectors: [gmail] }\nbudget: { minutes: 5, runs: 1 }',
      'export default async (alpha) => ({ words: await alpha.today() })',
      '\n  - name: After\n    does: Comes after it.\n    runs: { script: scripts/walled/run.js }',
    )
    const file = runner.fileOf(automation.id, runner.placeOf(automation) as never) as never
    const over = () => runner.overRuns(automation, file, Date.now())
    for (let i = 0; i < 3; i++) {
      const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
      expect(out.words).toMatch(/^Walled stopped at Walled: .*needs gmail connected/)
    }
    expect(over()).toBe(false)
    // once it can run, its one run of the day counts; and today is the person's own day
    world.connections.add('gmail', 'me@example.com', null, 'Gmail', ctx)
    const ran = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect([ran.state, ran.words]).toEqual(['ok', expect.stringContaining(dayOf())])
    expect(over()).toBe(true)
  }, 60_000)

  it('runs without a connection only some of its rows need: the script fails those rows', async () => {
    const { automation, runner } = await kitWith(
      'trigger: { every: day }\ntouches: [Orders]\nneeds: { some_rows: [gmail] }',
      'export default async () => ({ words: "ran" })',
    )
    const out = await runner.runAutomation(automation, undefined, {}, { asked: true })
    expect([out.state, out.words]).toEqual(['ok', 'Walled: ran'])
  }, 60_000)
})
