// What reaches a member (A8): a tag of them in a discussion or in notes, a row made theirs by its
// person field, a task given them; never their own doing, never a tag that was there before, and
// each seen once opened. A member is one of People, made in Contacts when People has no one of
// their name.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { keepDefaults } from '../modules/defaults.ts'
import { memberOfPerson, membersOf, personOfMember } from './members.ts'
import type { Table } from './shape/index.ts'
import { World } from './world.ts'

const alpha = { kind: 'alpha' as const }
let home: string
let world: World
let kenil: { actor: { kind: 'person'; id: string }; user: string }
let ann: { actor: { kind: 'person'; id: string }; user: string }
let issues: Table
let row: string

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-for-you-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  await keepDefaults(world, { actor: { kind: 'system' } })
  const owner = world.owner('Kenil')
  kenil = { actor: { kind: 'person', id: owner.id }, user: owner.id }
  const { id } = world.accounts.add('Ann', 'ann@studio.example', {
    actor: kenil.actor,
    user: owner.id,
  })
  ann = { actor: { kind: 'person', id }, user: id }
  const m = world.shape.makeModule('Workspace', { actor: alpha })
  issues = world.shape.makeTable(
    m.id,
    'Issues',
    [
      { name: 'Title', kind: 'text' },
      { name: 'Owner', kind: 'person' },
      { name: 'Notes', kind: 'notes' },
    ],
    { actor: alpha },
  )
  ;[row] = world.records.add(
    issues.id,
    [
      {
        values: { Title: 'Payment taken twice' },
        provenance: { kind: 'stated', source: { message: 1, user: owner.id } },
      },
    ],
    kenil,
  ) as [string]
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('what reaches a member', () => {
  it('makes each member one of People, once, and knows them back', () => {
    expect(membersOf(world).map((u) => u.name)).toEqual(['Kenil', 'Ann'])
    const p = personOfMember(world, ann.user) as string
    expect(world.people.row(p)?.name).toBe('Ann')
    expect(personOfMember(world, ann.user)).toBe(p)
    expect(memberOfPerson(world, p)).toBe(ann.user)
  })

  it('tells a member they were tagged in a discussion, once, and never of their own line', () => {
    const p = personOfMember(world, ann.user) as string
    const s = world.discussion.say(row, `Can [@Ann](person:${p}) look by Friday?`, kenil)
    world.discussion.change(s.id, `Can [@Ann](person:${p}) look by Thursday?`, kenil)
    world.discussion.say(row, `On it, [@Ann](person:${p}) here.`, ann)
    const lines = world.forYou.list(ann.user)
    expect(lines.map((l) => [l.kind, l.record, l.words])).toEqual([
      ['tagged', row, 'Can @Ann look by Friday?'],
    ])
    expect(world.forYou.waiting(ann.user)).toBe(1)
    expect(world.forYou.seen(ann.user, { record: row })).toBe(1)
    expect(world.forYou.waiting(ann.user)).toBe(0)
  })

  it('tells a member of a tag in notes and of a row made theirs, by any door', () => {
    const p = personOfMember(world, ann.user) as string
    world.records.change(
      issues.id,
      [
        {
          id: row,
          values: { Notes: `Ask [@Ann](person:${p})`, Owner: p },
          provenance: { kind: 'stated', source: { message: 2, user: kenil.user } },
        },
      ],
      kenil,
    )
    // written again unchanged: nothing more
    world.records.change(
      issues.id,
      [
        {
          id: row,
          values: { Title: 'Payment taken twice!' },
          provenance: { kind: 'stated', source: { message: 3, user: kenil.user } },
        },
      ],
      kenil,
    )
    expect(
      world.forYou
        .list(ann.user)
        .map((l) => l.kind)
        .sort(),
    ).toEqual(['owner', 'tagged'])
  })

  it('tells a member of a task given them, and not the one who gave it to themself', () => {
    world.tasks.add({ title: 'Send the test plan', owner: { kind: 'person', id: ann.user } }, kenil)
    world.tasks.add({ title: 'My own', owner: { kind: 'person', id: kenil.user } }, kenil)
    expect(world.forYou.list(ann.user).map((l) => [l.kind, l.words])).toEqual([
      ['task', 'Send the test plan'],
    ])
    expect(world.forYou.list(kenil.user)).toEqual([])
  })
})
