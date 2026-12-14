// A column deleted from its menu: out of the table, its values kept, tombstoned so a kit's update
// leaves it out, and back as it was from Logs (Bring back); a revert of that bring-back takes it
// out again. A summary reading it, or a table's last column, refuses.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { activityView } from '../../api/activity-view.ts'
import type { Engine } from '../../engine/engine.ts'
import { EFFECTS } from '../../engine/tools/common.ts'
import { applyShape } from '../../engine/tools/shape.ts'
import { revert, undoable } from '../records/index.ts'
import { World } from '../world.ts'

let home: string
let world: World
const person = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-delete-column-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const listings = () => {
  const m = world.shape.makeModule('Rentals', person)
  const t = world.shape.makeTable(
    m.id,
    'Listings',
    [
      { name: 'Address', kind: 'text' },
      { name: 'Rent', kind: 'number' },
    ],
    person,
  )
  world.records.add(
    t.id,
    [
      {
        values: { Address: '1 Elm', Rent: 1200 },
        provenance: { kind: 'estimated', basis: 'a test' },
      },
      {
        values: { Address: '2 Oak', Rent: 900 },
        provenance: { kind: 'estimated', basis: 'a test' },
      },
    ],
    person,
  )
  return t
}
const rentOf = (tableId: string) => world.records.list(tableId).map((r) => r.values.rent ?? null)
const removal = () => world.lines({ kinds: ['removed'] }).find((l) => l.data.deleted === true)

it('takes the column out with its values kept, and Bring back puts it back as it was', () => {
  const t = listings()
  const rent = t.fields.find((f) => f.name === 'Rent')?.id as string
  world.shape.deleteField(t.id, rent, person)
  expect(world.shape.table(t.id)?.fields.map((f) => f.name)).toEqual(['Address'])
  expect(world.shape.tombstoned(t.module.id, 'field', 'Rent')).toBe(true)
  const line = removal()
  expect(line?.words).toBe('Deleted the column Rent from Listings, with its 2 values.')

  // Logs lists it with Bring back
  const { activity } = activityView(
    { world, engine: {} as Engine, user: world.owner('Kenil'), visiting: () => null },
    () => 'You',
  )
  const entry = activity().find((e) => e.id === `removal-${line?.id}`)
  expect(entry?.undo?.label).toBe('Bring back')
  const target = { line: line?.id as number }
  expect(undoable(world.records, target)).toBe(true)
  const preview = revert(world.records, target, person, 'the removal', { preview: true })
  expect(preview.words).toBe('In Listings, the column Rent comes back.')
  expect(world.shape.table(t.id)?.fields.map((f) => f.name)).toEqual(['Address'])

  revert(world.records, target, person, 'the removal')
  expect(world.shape.table(t.id)?.fields.map((f) => f.name)).toEqual(['Address', 'Rent'])
  expect(rentOf(t.id).sort((a, b) => Number(a) - Number(b))).toEqual([900, 1200])
  expect(world.shape.tombstoned(t.module.id, 'field', 'Rent')).toBe(false)
  const back = world.lines({ kinds: ['reverted'] })[0]
  expect(back?.words).toBe('Brought back the column Rent to Listings, with its values.')

  // the bring-back reverted: out again, and back again after that
  revert(world.records, { line: back?.id as number }, person, 'the revert')
  expect(world.shape.table(t.id)?.fields.map((f) => f.name)).toEqual(['Address'])
  const again = world.lines({ kinds: ['reverted'] }).at(-1)
  revert(world.records, { line: again?.id as number }, person, 'the revert')
  expect(rentOf(t.id).sort((a, b) => Number(a) - Number(b))).toEqual([900, 1200])
})

it('leaves it out when a column of its name was added since', () => {
  const t = listings()
  world.shape.deleteField(t.id, 'Rent', person)
  world.shape.addFields(t.id, [{ name: 'Rent', kind: 'text' }], person)
  expect(() => revert(world.records, { line: removal()?.id as number }, person, 'x')).toThrow(
    /a column named Rent is there now/,
  )
})

it('refuses a table’s last column, and one a summary reads', () => {
  const t = listings()
  world.shape.deleteField(t.id, 'Rent', person)
  expect(() => world.shape.deleteField(t.id, 'Address', person)).toThrow(/at least one column/)
  const owners = world.shape.makeTable(
    t.module.id,
    'Owners',
    [{ name: 'Name', kind: 'text' }],
    person,
  )
  world.shape.addFields(t.id, [{ name: 'Owner', kind: 'relation', relatesTo: owners.id }], person)
  world.shape.addFields(
    owners.id,
    [{ name: 'Homes', kind: 'summary', summary: { of: t.id, op: 'count' } }],
    person,
  )
  expect(() => world.shape.deleteField(t.id, 'Owner', person)).toThrow(
    /Homes in Owners reads Owner; delete it first/,
  )
})

it('is Alpha’s too, through the shape tool, asked as a removal is', () => {
  const t = listings()
  expect(EFFECTS.shape?.({ action: 'remove_field' })).toBe('remove')
  const alpha = { actor: { kind: 'alpha' as const }, user: 'u_1' }
  expect(
    applyShape(world, { action: 'remove_field', table: 'Listings', field: 'rent' }, alpha),
  ).toBe(
    'Deleted the column Rent from Listings; its values are kept, and Bring back in Logs puts it back.',
  )
  expect(world.shape.table(t.id)?.fields.map((f) => f.name)).toEqual(['Address'])
})
