// A field a kit keeps for its scripts (`kept`): never served to the window or the model's reads,
// never typed into, while its scripts read and write it as any field.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Engine } from '../engine/engine.ts'
import { install } from '../modules/kits/index.ts'
import { World } from '../world/world.ts'
import { buildServer } from './server.ts'
import type { TableView } from './types.ts'

let home: string
let world: World
let engine: Engine
const token = 'secret-token'
const ok = { host: '127.0.0.1:4700', 'x-alpha-token': token }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-kept-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  engine = new Engine(world)
})
afterEach(() => {
  engine.close()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

async function kitOf(tables: string): Promise<string> {
  const kit = join(home, 'kit')
  mkdirSync(kit)
  writeFileSync(
    join(kit, 'module.yaml'),
    `name: Tracker
version: 0.1.0
api: 7
business_case: { for: A team, keeps: Its features, decides: What to build }
tables:
${tables}`,
  )
  return kit
}

it('keeps a kept field out of sight and out of reach of a person’s typing', async () => {
  const kit = await kitOf(`  - name: Features
    about: A feature.
    fields:
      - { name: Name, kind: text, about: Its name. }
      - { name: Seen as, kind: text, kept: true, about: What it held when last looked at. }
`)
  const owner = world.owner('Kenil')
  await install(world, kit, { actor: { kind: 'person', id: owner.id }, user: owner.id })
  const t = world.shape.table('Features')
  if (!t) throw new Error('no table')
  world.records.land(
    t.id,
    [{ key: 'a', values: { Name: 'Payments', 'Seen as': 'x1' } }],
    { connector: 'kit', account: 'Tracker' },
    { actor: { kind: 'system' } },
  )
  const row = world.records.byKey(t.id, 'a')
  const a = buildServer({ engine, user: owner, token, ports: [4700] })
  const view = (await a.inject({ url: `/api/tables/${t.id}`, headers: ok })).json() as TableView
  expect(view.fields.map((f) => f.name)).toEqual(['Name'])
  const typed = await a.inject({
    method: 'POST',
    url: `/api/tables/${t.id}/rows/${row}`,
    headers: ok,
    payload: { field: 'Seen as', value: 'y' },
  })
  expect(typed.statusCode).toBe(409)
  expect(world.records.list(t.id)[0]?.values.seen_as).toBe('x1')
  await a.close()
})
