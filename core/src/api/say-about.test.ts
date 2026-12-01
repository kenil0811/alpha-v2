// What a message is about, read behind the person's words (Kenil, 29 Nov): each kind names today's
// names, and one that is not there is refused before anything is sent.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { World } from '../world/world.ts'
import { aboutLine } from './say-about.ts'

let home: string
let world: World
beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-about-'))
  world = await World.open(join(home, 'tenants', 't_test'))
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('what a message is about', () => {
  it('names the place, the row and the field in today’s words, behind the person’s', () => {
    const owner = world.owner('Kenil')
    const ctx = { actor: { kind: 'person' as const, id: owner.id }, user: owner.id }
    const m = world.shape.makeModule('Leads', ctx)
    const t = world.shape.makeTable(
      m.id,
      'Leads',
      [
        { name: 'Name', kind: 'text' },
        { name: 'Region', kind: 'choice', choices: ['Ohio'] },
      ],
      ctx,
    )
    const [row] = world.records.add(
      t.id,
      [
        {
          values: { Name: 'Oat Mill' },
          provenance: { kind: 'estimated', basis: 'a made-up lead' },
        },
      ],
      { actor: { kind: 'alpha' } },
    )
    expect(aboutLine(world, { kind: 'boundary', module: m.id })).toMatch(
      /Leads's Boundaries.*module Leads/,
    )
    expect(aboutLine(world, { kind: 'row', row: row as string })).toMatch(/Oat Mill in Leads/)
    // what is remembered about the row comes with it (memory step 4), this person's own included
    world.memories.save({
      user: owner.id,
      text: 'The owner only takes calls',
      essential: false,
      origin: 'agent',
      learnedBy: null,
      saidBy: owner.id,
      turn: null,
      row: row as string,
    })
    expect(aboutLine(world, { kind: 'row', row: row as string }, owner.id)).toMatch(
      /remembers about this row.*\n- The owner only takes calls \(noted .*; about .*Oat Mill\)/s,
    )
    expect(aboutLine(world, { kind: 'row', row: row as string }, 'u_other')).not.toMatch(/calls/)
    expect(aboutLine(world, { kind: 'choice', table: 'Leads', field: 'Region' })).toMatch(
      /new choice of Region in Leads/,
    )
    expect(() => aboutLine(world, { kind: 'row', row: 'r_gone' })).toThrow(/not there/)
    expect(() => aboutLine(world, { kind: 'automation', module: 'm_gone' })).toThrow(/not there/)
  })
})
