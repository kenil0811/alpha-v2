// Keeping files in a module from the desk: where they may go, what is checked, and the commit.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { World } from '../world/world.ts'
import { automations } from './automations.ts'
import { history } from './git.ts'
import { keep } from './keep.ts'
import { noteTried } from './tried.ts'

let home: string
let world: World
const ctx = { actor: { kind: 'alpha' as const }, user: 'u_1', turn: '7' }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-keep-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const AUTOMATION =
  '---\nname: Reader\ntrigger: { every: day, at: "06:30" }\nsteps:\n  - name: Reader\n    does: Reads the list each morning.\n    runs: { script: scripts/read/run.js }\n---\nReads the list each morning.\n'

describe('keep', () => {
  it('keeps code under scripts/ only: a skill is a how-to, and an automation runs a script', async () => {
    const m = world.shape.makeModule('Listings', ctx)
    await expect(
      keep(world, m, 'skills/read/run.js', 'export default async () => ({})\n', ctx),
    ).rejects.toThrow(/A skill is a how-to, never code: keep skills\/read\/run.js under scripts\//)
    await expect(
      keep(world, m, 'workflows/reader.md', AUTOMATION.replace('scripts/read', 'skills/read'), ctx),
    ).rejects.toThrow(/Reader runs skills\/read\/run.js; a module's code is kept under scripts\//)
  })

  it('keeps a reader and its automation as commits, and the automation is on', async () => {
    const m = world.shape.makeModule('Listings', ctx)
    await expect(keep(world, m, 'workflows/reader.md', AUTOMATION, ctx)).rejects.toThrow(
      /scripts\/read\/run.js, which is not kept yet/,
    )
    await keep(
      world,
      m,
      'skills/read/SKILL.md',
      '---\nname: read\ndescription: Reads the list.\n---\nOpens the list.\n',
      ctx,
    )
    await keep(
      world,
      m,
      'scripts/read/run.js',
      'export default async () => ({ words: "ok" })\n',
      ctx,
    )
    // nothing untried runs on the firm's rows: kept by an agent before a try, it waits paused
    const said = await keep(world, m, 'workflows/reader.md', AUTOMATION, ctx)
    expect(said).toBe(
      'Kept workflows/reader.md in Listings. Reader is paused until a try of it passes: try it with run on made-up rows, and a try that works switches it on.',
    )
    expect(automations(world, m.id).map((a) => [a.name, a.state])).toEqual([['Reader', 'paused']])
    // a try of its code passed: kept again, it goes on
    noteTried(world, m, 'scripts/read/run.js', 'Reader')
    expect(await keep(world, m, 'workflows/reader.md', undefined, ctx)).toBe(
      'workflows/reader.md in Listings was already kept as it is. Reader is on: a try of its code passed.',
    )
    expect(automations(world, m.id).map((a) => [a.name, a.state])).toEqual([['Reader', 'on']])
    // its code changed since: the next keep of its script pauses it again until it is tried
    await keep(
      world,
      m,
      'scripts/read/run.js',
      'export default async () => ({ words: "ok!" })\n',
      ctx,
    )
    expect(automations(world, m.id).map((a) => [a.name, a.state])).toEqual([['Reader', 'paused']])
    noteTried(world, m, 'scripts/read/run.js', 'Reader')
    // what it does is said again with its code (rules W9): kept with the same words, it is refused
    await expect(keep(world, m, 'workflows/reader.md', undefined, ctx)).rejects.toThrow(
      /say what Reader does now/,
    )
    const says = AUTOMATION.replace(
      'does: Reads the list each morning.',
      'does: Reads the list each morning and says it went ok.',
    )
    await keep(world, m, 'workflows/reader.md', says, ctx)
    expect((await history(m.dir)).map((c) => c.message)).toEqual([
      'Kept workflows/reader.md',
      'Kept scripts/read/run.js',
      'Kept workflows/reader.md',
      'Kept scripts/read/run.js',
      'Kept skills/read/SKILL.md',
    ])
    expect(readFileSync(join(m.dir, 'scripts/read/run.js'), 'utf8')).toContain('words')
    expect(await keep(world, m, 'workflows/reader.md', undefined, ctx)).toBe(
      'workflows/reader.md in Listings was already kept as it is.',
    )
    // a person's own keep (a card's Do it now) is theirs: no try is asked of them
    const person = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
    await keep(
      world,
      m,
      'scripts/read/run.js',
      'export default async () => ({ words: "ok?" })\n',
      person,
    )
    expect(automations(world, m.id).map((a) => [a.name, a.state])).toEqual([['Reader', 'on']])
  })

  it('keeps only in a module’s places, and checks what it can', async () => {
    const m = world.shape.makeModule('Listings', ctx)
    await expect(keep(world, m, 'module.yaml', 'network: [x.com]', ctx)).rejects.toThrow(
      /is none of these/,
    )
    await expect(keep(world, m, 'skills/../../escape.js', 'x', ctx)).rejects.toThrow(
      /not a place in a module/,
    )
    await expect(keep(world, m, 'skills/read/SKILL.md', 'Just words.', ctx)).rejects.toThrow(
      /needs front matter/,
    )
    await expect(
      keep(world, m, 'workflows/bad.md', '---\ntrigger: { every: fortnight }\n---\n', ctx),
    ).rejects.toThrow(/is not right/)
  })
})
