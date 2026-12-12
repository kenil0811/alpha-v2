// A connector added to Alpha, then a newer one of it: it takes the first one's place with its
// connections going on, and one that does not load leaves the first as it was. A made-up connector.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MemorySecrets } from '@alpha/connector-sdk'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { linkShared } from '../connectors/discover.ts'
import { ConnectorService } from '../connectors/service.ts'
import { Engine } from '../engine/engine.ts'
import { World } from '../world/world.ts'
import { buildServer } from './server.ts'
import type { ConnectorsView } from './types.ts'

const MADE = join(import.meta.dirname, '../../../journeys/fixtures/connectors/tenant')
const ok = { host: '127.0.0.1:4700', 'x-alpha-token': 'secret-token' }
let home: string
let world: World
let engine: Engine
let svc: ConnectorService

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-added-'))
  mkdirSync(join(home, 'connectors'))
  world = await World.open(join(home, 'tenants', 't_test'))
  svc = new ConnectorService(world, { secrets: new MemorySecrets(), known: [] })
  engine = new Engine(world, { connectors: svc })
})
afterEach(() => {
  engine.close()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

it('a newer one takes its place, and its connections go on', async () => {
  const app = buildServer({
    engine,
    user: world.owner('Kenil'),
    token: 'secret-token',
    ports: [4700],
    connectorsDir: join(home, 'connectors'),
    data: { install: () => ({ developer: true }) } as never,
  })
  // the made-up connector as one of its versions, its file changed as that one would have it
  const add = async (n: string, change: (js: string) => string) => {
    const folder = join(home, n)
    cpSync(MADE, folder, { recursive: true })
    linkShared(folder)
    const file = join(folder, 'index.js')
    writeFileSync(file, change(readFileSync(file, 'utf8')))
    return app.inject({ method: 'POST', url: '/api/connectors', headers: ok, payload: { folder } })
  }
  const named = (title: string) => (js: string) => js.replace(/title: '[^']+'/, `title: '${title}'`)
  const titles = async () =>
    (
      (await app.inject({ url: '/api/connectors', headers: ok })).json() as ConnectorsView
    ).connectors.map((c) => c.title)
  const first = await add('one', named('First'))
  expect(first.json()).toMatchObject({ title: 'First' })
  world.connections.add(first.json().name, home, null, 'First', { actor: { kind: 'alpha' } })

  expect((await add('two', named('Second'))).statusCode).toBe(200)
  expect(await titles()).toEqual(['Second'])
  expect(world.connections.list()).toHaveLength(1)
  expect(world.lines({ kinds: ['connector_added'] }).at(-1)?.words).toBe(
    'Updated the connector Second.',
  )

  // one that does not load: the one there stays, whole
  const broken = await add('three', () => 'export const connector = { manifest: {} }')
  expect(broken.statusCode).not.toBe(200)
  expect(await titles()).toEqual(['Second'])
  const kept = join(home, 'connectors', first.json().name)
  expect(readFileSync(join(kept, 'index.js'), 'utf8')).toMatch(/title: 'Second'/)
  expect(existsSync(join(home, 'connectors', `.was-${first.json().name}`))).toBe(false)
  await app.close()
}, 90_000)
