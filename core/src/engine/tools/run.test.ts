// The run tool tries a module's script or automation in a world of its own (modules/trial.ts), and
// runs it in the person's world only on their own words asking for it now. A run there is waited
// for a short while: a quick script's outcome comes back, and a whole automation that takes longer
// goes on by itself while the turn is told it is running.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { config } from '../../config.ts'
import { automations, syncAutomations } from '../../modules/automations.ts'
import { AutomationRunner } from '../../modules/runs/index.ts'
import type { Module } from '../../world/shape/index.ts'
import type { User } from '../../world/world.ts'
import { World } from '../../world/world.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { runTools } from './run.ts'

let home: string
let world: World
let user: User
let module: Module
let runner: AutomationRunner
let run: ToolEntry

// longer than the wait for an automation, by a second
const SLOW_MS = (config.limits().run_wait_seconds.automation + 1) * 1000

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-run-tool-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  user = world.owner('Kenil')
  module = world.shape.makeModule('Reading room', { actor: { kind: 'alpha' } })
  mkdirSync(join(module.dir, 'scripts', 'read'), { recursive: true })
  mkdirSync(join(module.dir, 'workflows'), { recursive: true })
  writeFileSync(
    join(module.dir, 'scripts', 'read', 'quick.js'),
    'export default async (alpha) => ({ words: `Read ${alpha.input.what}.` })\n',
  )
  writeFileSync(
    join(module.dir, 'scripts', 'read', 'slow.js'),
    `export default async () => {\n  await new Promise((r) => setTimeout(r, ${SLOW_MS}))\n  return { words: 'Every source read.' }\n}\n`,
  )
  writeFileSync(
    join(module.dir, 'workflows', 'read-everything.md'),
    '---\nname: Read everything\ntrigger: { every: day, at: "07:00" }\nsteps:\n  - name: Read everything\n    does: Reads every source.\n    runs: { script: scripts/read/slow.js }\n---\nReads every source.\n',
  )
  syncAutomations(world, module, 'on')
  runner = new AutomationRunner(world, () => ({}) as unknown as BrowserEngine, { owner: user.id })
  const current = { user, turn: '1', said: null, message: 'run it now' }
  const tooling = {
    world,
    hands: { runner, browser: () => ({}) as unknown as BrowserEngine },
    here: { current, fromSubagent: false, touched: new Set<string>(), afterTurn: [] },
    ctx: () => ({ actor: { kind: 'alpha' }, user: user.id, turn: current.turn, said: null }),
  } as unknown as Tooling
  run = runTools(tooling).find((t) => t.name === 'run') as ToolEntry
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const said = async (input: Record<string, unknown>) => {
  const r = await run.handler(input)
  return JSON.parse(r.content.map((c) => ('text' in c ? c.text : '')).join('')) as {
    state: string
    words: string
  }
}

describe('the run tool', () => {
  it('gives back the outcome of a script that ends within the wait', async () => {
    const out = await said({
      module: 'Reading room',
      script: 'scripts/read/quick.js',
      input: { what: 'one page' },
      real: true,
      asked_in: 'run it now',
    })
    expect(out.state).toBe('ok')
    expect(out.words).toContain('Read one page.')
  })

  it('tries in a world of its own by default, leaving no run in the person’s world', async () => {
    const out = (await said({
      module: 'Reading room',
      script: 'scripts/read/quick.js',
      input: { what: 'one page' },
    })) as { state: string; words: string; tried?: string; left?: unknown[] }
    expect(out.state).toBe('ok')
    expect(out.words).toContain('Read one page.')
    expect(out.tried).toMatch(/world of its own/)
    expect(out.left).toEqual([])
    expect(runner.runs(5)).toEqual([])
  })

  it('runs in the person’s world only on their own words, quoted', async () => {
    const refused = async (input: Record<string, unknown>) => {
      const r = await run.handler({
        module: 'Reading room',
        script: 'scripts/read/quick.js',
        ...input,
      })
      return r.isError ? r.content.map((c) => ('text' in c ? c.text : '')).join('') : null
    }
    expect(await refused({ real: true })).toMatch(/takes their own words asking for it now/)
    expect(await refused({ real: true, asked_in: 'go ahead and read it all' })).toMatch(
      /takes their own words/,
    )
    expect(await refused({ real: true, asked_in: 'Run  it NOW' })).toBeNull()
  })

  it('leaves a long automation running by itself and says so, and the run still ends', async () => {
    const started = Date.now()
    const out = await said({
      module: 'Reading room',
      automation: 'Read everything',
      real: true,
      asked_in: 'run it now',
    })
    expect(out.state).toBe('running')
    expect(out.words).toMatch(/Read everything is still running and goes on by itself/)
    // the turn was not held for the whole run
    expect(Date.now() - started).toBeLessThan(SLOW_MS)
    const [automation] = automations(world, module.id)
    expect(runner.runs(5).find((r) => r.automation === automation?.id)?.state).toBe('running')
    // it goes on to its end with nobody waiting
    await new Promise((r) => setTimeout(r, 3000))
    const ended = runner.runs(5).find((r) => r.automation === automation?.id)
    expect(ended?.state).toBe('ok')
    expect(ended?.words).toContain('Every source read.')
  }, 30_000)
})
