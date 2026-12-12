// Export module and bringing a file in, through the window's routes (the 8 Dec plan, step 1): anyone
// signed in exports, and each export is a line in Logs; the file comes back as bytes with its name;
// only the owner brings one in, and the look before Import says what it is, unsigned.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Engine } from '../engine/engine.ts'
import { syncAutomations } from '../modules/automations.ts'
import type { User } from '../world/world.ts'
import { World } from '../world/world.ts'
import { buildServer } from './server.ts'
import type { ExportView, ModuleView, PackLookView } from './types.ts'

const ok = { host: '127.0.0.1:4700', 'x-alpha-token': 'secret-token' }
let home: string
let world: World
let engine: Engine
let owner: User
beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-export-api-'))
  world = await World.open(join(home, 'a', 'tenants', 't_test'))
  engine = new Engine(world)
  owner = world.owner('Kenil')
})
afterEach(() => {
  engine.close()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const serve = (e: Engine, u: User) =>
  buildServer({ engine: e, user: u, token: 'secret-token', ports: [4700] })

// A module as a conversation leaves it: a table, notes, a workflow with its script.
function made(): string {
  const alpha = { actor: { kind: 'alpha' as const } }
  const m = world.shape.makeModule('Bakery', alpha)
  world.shape.makeTable(m.id, 'Orders', [{ name: 'Item', kind: 'text' }], alpha)
  writeFileSync(join(m.dir, 'NOTES.md'), '# Bakery\n\nOrders, one row each.\n')
  mkdirSync(join(m.dir, 'scripts', 'count'), { recursive: true })
  writeFileSync(
    join(m.dir, 'scripts', 'count', 'run.js'),
    "export default async (alpha) => ({ orders: (await alpha.rows.list('Orders')).length })\n",
  )
  mkdirSync(join(m.dir, 'workflows'), { recursive: true })
  writeFileSync(
    join(m.dir, 'workflows', 'count.md'),
    '---\nname: Count\ntrigger: { every: day, at: "07:00" }\nsteps:\n  - name: Count\n    does: Counts the orders.\n    runs: { script: scripts/count/run.js }\ntouches: [Orders]\n---\nCounts the orders.\n',
  )
  world.shape.writeManifest(m)
  syncAutomations(world, m, 'paused')
  return m.id
}

it('lets a member export, sends the file with its name, and journals each export', async () => {
  const id = made()
  const member = world.user(
    world.accounts.add('Priya', 'priya@example.com', { actor: { kind: 'person', id: owner.id } })
      .id,
  ) as User
  const a = serve(engine, member)
  const look = (
    await a.inject({ url: `/api/modules/${id}/export`, headers: ok })
  ).json() as ExportView
  expect(look).toMatchObject({
    module: 'Bakery',
    about: 'Orders, one row each.',
    files: [{ name: 'Bakery', version: '0.1.0', file: 'bakery-0.1.0.alphakit' }],
    refused: null,
  })
  const res = await a.inject({
    method: 'POST',
    url: `/api/modules/${id}/export`,
    headers: ok,
    payload: { setup: false },
  })
  expect(res.statusCode).toBe(200)
  expect(res.headers['content-type']).toBe('application/octet-stream')
  expect(res.headers['content-disposition']).toBe('attachment; filename="bakery-0.1.0.alphakit"')
  expect(res.rawPayload.length).toBeGreaterThan(100)
  const line = world.lines({ kinds: ['exported'] }).at(-1)
  expect(line?.user).toBe(member.id)
  expect(line?.words).toMatch(/^Exported Bakery 0\.1\.0: 1 table, 1 workflow, 1 script, no rows\.$/)
  await a.close()
})

it('brings a file in for the owner only, after a look that says what it is', async () => {
  const id = made()
  const a = serve(engine, owner)
  const bytes = (
    await a.inject({ method: 'POST', url: `/api/modules/${id}/export`, headers: ok, payload: {} })
  ).rawPayload
  await a.close()
  const other = await World.open(join(home, 'b', 'tenants', 't_other'))
  const otherEngine = new Engine(other)
  const theirs = other.owner('Ann')
  const member = other.user(
    other.accounts.add('Priya', 'priya@example.com', { actor: { kind: 'person', id: theirs.id } })
      .id,
  ) as User
  const file = {
    ...ok,
    'content-type': 'application/octet-stream',
    'x-file-name': 'bakery-0.1.0.alphakit',
  }
  try {
    const m = serve(otherEngine, member)
    const theirLook = (
      await m.inject({ method: 'POST', url: '/api/kits/pack/look', headers: file, payload: bytes })
    ).json() as PackLookView
    expect(theirLook.refused).toBe('Only the owner can install a module.')
    const refused = await m.inject({
      method: 'POST',
      url: '/api/kits/pack',
      headers: file,
      payload: bytes,
    })
    expect(refused.json().problem).toBe('Only the owner can install a module.')
    await m.close()
    const b = serve(otherEngine, theirs)
    const look = (
      await b.inject({ method: 'POST', url: '/api/kits/pack/look', headers: file, payload: bytes })
    ).json() as PackLookView
    expect(look).toEqual({
      name: 'Bakery',
      version: '0.1.0',
      about: 'Orders, one row each.',
      signed: false,
      there: null,
      same: false,
      refused: null,
      keeps: [],
    })
    expect(other.shape.ownModule('Bakery')).toBeUndefined() // a look keeps nothing
    const done = await b.inject({
      method: 'POST',
      url: '/api/kits/pack',
      headers: file,
      payload: bytes,
    })
    expect(done.json().words).toBe('Installed Bakery 0.1.0, its workflows paused.')
    const there = other.shape.ownModule('Bakery')
    const view = (
      await b.inject({ url: `/api/modules/${there?.id}`, headers: ok })
    ).json() as ModuleView
    expect(view.kit).toMatchObject({
      version: '0.1.0',
      signed: false,
      imported: expect.any(String),
    })
    await b.close()
  } finally {
    otherEngine.close()
    other.close()
  }
})
