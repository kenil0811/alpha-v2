// A table a module names in its uses is that module's, though another module has one it calls the same
// (Kenil's two job searches side by side, 13 Dec).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { World } from '../../world/world.ts'
import { install } from '../kits/index.ts'
import { AutomationRunner } from './index.ts'

let home: string
let world: World
const ctx = { actor: { kind: 'system' as const } }
beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-uses-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

function kit(name: string, rest: string): string {
  const dir = join(home, name)
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  writeFileSync(join(dir, 'module.yaml'), `name: ${name}\nversion: 0.1.0\napi: 7\n${rest}`)
  return dir
}
const jobs = `tables:\n  - name: Jobs\n    about: A job.\n    fields: [{ name: Title, kind: text, about: Its title. }]\n`

it('reads the table of the module it names, not another of that name', async () => {
  const old = await install(world, kit('First', jobs), ctx)
  const was = world.shape.tables(old.id)[0]
  if (!was) throw new Error('No table.')
  world.records.land(was.id, [{ key: 'a', values: { Title: 'Old' } }], { connector: 'x' }, ctx)
  world.shape.rename({ table: was.id }, 'Old jobs', { actor: { kind: 'person', id: 'u_1' } })
  const now = await install(world, kit('Second', jobs), ctx)
  const t = world.shape.tables(now.id)[0]
  if (!t) throw new Error('No table.')
  world.records.land(t.id, [{ key: 'b', values: { Title: 'New' } }], { connector: 'x' }, ctx)
  const dir = kit('Third', `uses: [{ kit: Second, tables: [Jobs] }]\ntables: []\n`)
  writeFileSync(
    join(dir, 'scripts', 'read.js'),
    "export default async (alpha) => ({ words: (await alpha.rows.list('Jobs')).map((j) => j.values.Title).join() })\n",
  )
  const third = await install(world, dir, ctx)
  const r = new AutomationRunner(world, () => ({}) as unknown as BrowserEngine)
  const out = await r.runScript(third, 'scripts/read.js', {}, 'the test', null)
  expect(out.words).toBe('the test: New')
})
