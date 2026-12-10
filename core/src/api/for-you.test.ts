// What reaches a member, through the window (A8): the @ list offers members first, then agents,
// then rows, then contacts; a member tagged finds it under For you, seen once the row is opened;
// an agent tagged by a person gets a task on that row, given to it, to answer in its discussion.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Engine } from '../engine/engine.ts'
import { keepAgent } from '../modules/agents.ts'
import { keepDefaults } from '../modules/defaults.ts'
import { personOfMember } from '../world/members.ts'
import { World } from '../world/world.ts'
import type { ForYouView, MentionView } from './for-you-types.ts'
import { buildServer } from './server.ts'

let home: string
let world: World
let engine: Engine
const token = 'secret-token'
const ok = { host: '127.0.0.1:4700', 'x-alpha-token': token }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-for-you-api-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  await keepDefaults(world, { actor: { kind: 'system' } })
  engine = new Engine(world)
})
afterEach(() => {
  engine.close()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

it('offers members first, wakes a tagged agent on the row, and shows a tagged member For you', async () => {
  const owner = world.owner('Kenil')
  const person = { actor: { kind: 'person' as const, id: owner.id }, user: owner.id }
  const { id: ann } = world.accounts.add('Annika', 'annika@studio.example', person)
  await keepAgent(
    world,
    'Annalist',
    { title: 'Reads the numbers', description: 'Reads the numbers.', instructions: 'Read them.' },
    person,
    null,
  )
  const m = world.shape.makeModule('Workspace', { actor: { kind: 'alpha' } })
  const t = world.shape.makeTable(m.id, 'Issues', [{ name: 'Title', kind: 'text' }], {
    actor: { kind: 'alpha' },
  })
  const [row] = world.records.add(
    t.id,
    [
      {
        values: { Title: 'Annual report late' },
        provenance: { kind: 'stated', source: { message: 1, user: owner.id } },
      },
    ],
    person,
  ) as [string]
  const a = buildServer({ engine, user: owner, token, ports: [4700] })
  const offered = (
    await a.inject({ url: '/api/mentions?words=ann', headers: ok })
  ).json() as MentionView[]
  expect(offered.map((o) => o.kind)).toEqual(['member', 'agent', 'row'])
  const p = personOfMember(world, ann) as string
  const agent = world.agents.byName('Annalist')?.id as string
  const said = await a.inject({
    method: 'POST',
    url: `/api/rows/${row}/discussion`,
    headers: ok,
    payload: { words: `[@Annika](person:${p}) [@Annalist](agent:${agent}) can you look?` },
  })
  expect(said.statusCode).toBe(200)
  const given = world.tasks.list({ owner: { kind: 'alpha', id: agent } })
  expect(given.map((x) => [x.title, x.place.row, !!x.given])).toEqual([
    ['Answer Kenil on Annual report late', row, true],
  ])
  // Annika's own window
  const b = buildServer({ engine, user: world.user(ann) as never, token, ports: [4700] })
  const hers = (await b.inject({ url: '/api/for-you', headers: ok })).json() as ForYouView
  expect(hers.waiting).toBe(1)
  expect(hers.lines[0]).toMatchObject({ kind: 'tagged', by: 'Kenil', row: { id: row } })
  await b.inject({ url: `/api/rows/${row}/discussion`, headers: ok })
  expect(
    ((await b.inject({ url: '/api/for-you', headers: ok })).json() as ForYouView).waiting,
  ).toBe(0)
  await a.close()
  await b.close()
})
