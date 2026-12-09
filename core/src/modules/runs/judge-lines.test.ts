// Alpha judging a module's judged lines (29 Nov): only the pairs that changed, rows a check of
// code's already failed left out, verdicts kept by line and row for the script, and never a pair
// it did not ask. The model is a stub: tests never call it.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Table } from '../../world/shape/index.ts'
import { World } from '../../world/world.ts'
import { install } from '../kits/index.ts'
import { judgeLines, verdictOf } from './judge-lines.ts'

const BIDS = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'journeys',
  'fixtures',
  'kits',
  'bids',
)
let home: string
let world: World
let person: { actor: { kind: 'person'; id: string }; user: string }
let criteria: Table
let bids: Table

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-judge-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  const owner = world.owner('Kenil')
  person = { actor: { kind: 'person', id: owner.id }, user: owner.id }
  await install(world, BIDS, person)
  criteria = world.shape.table('Bid criteria') as Table
  bids = world.shape.table('Bids') as Table
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const rowOf = (name: string) =>
  world.records.list(bids.id).find((r) => r.values.name === name)?.id as string

// A stub model: says yes to the family firms and no to the rest, and one pair it was never asked.
function model() {
  const prompts: string[] = []
  return {
    prompts,
    ask: async (prompt: string) => {
      prompts.push(prompt)
      const rows = [...prompt.matchAll(/^- (R\d+): (.*)$/gm)]
      return {
        answer: {
          verdicts: [
            ...rows.map(([, row, text]) => ({
              row,
              line: 'L1',
              verdict: /family/i.test(text ?? '') ? 'yes' : 'no',
              why: /family/i.test(text ?? '') ? 'a family firm' : 'not a family firm',
            })),
            { row: `R${rows.length + 1}`, line: 'L1', verdict: 'yes', why: 'never asked' },
          ],
          tokens: 0,
        },
        tokens: 0,
      }
    },
  }
}

describe('Alpha judging a judged line', () => {
  it('judges only rows still in play, keeps each verdict, and asks again only on a change', async () => {
    const line = world.text.save(
      world,
      criteria,
      { under: 'A bid fits when', words: 'Prefer family firms with a long trading history' },
      { reading: { field: 'Bids', test: 'Alpha judges', value: 'Prefer family firms' } },
      person,
    )
    const m = model()
    const first = await judgeLines(world, bids.module.id, m.ask, person)
    // Elm Court is over the price line, so it is decided and never sent
    expect(first).toEqual({ rows: 3, calls: 1 })
    expect(m.prompts[0]).not.toContain('Elm Court')
    expect(m.prompts[0]).toContain('Prefer family firms with a long trading history')
    expect(verdictOf(world, line.key, rowOf('Harbor Mill'))).toEqual({
      verdict: 'yes',
      why: 'a family firm',
    })
    expect(verdictOf(world, line.key, rowOf('Oak Lane')).verdict).toBe('no')
    // the pair it never asked is never kept
    expect(verdictOf(world, line.key, rowOf('Elm Court')).verdict).toBeNull()
    // a script reads it by the line's row too
    const lineRow = world.records.byKey(criteria.id, `text:${line.key}`) as string
    expect(verdictOf(world, lineRow, rowOf('Pine Row')).verdict).toBe('yes')
    // nothing changed: no call
    expect(await judgeLines(world, bids.module.id, m.ask, person)).toEqual({ rows: 0, calls: 0 })
    // one bid's own words changed: that bid alone
    world.records.change(
      bids.id,
      [
        {
          id: rowOf('Oak Lane'),
          values: { Note: 'A family firm since 1990' },
          provenance: { kind: 'stated' },
        },
      ],
      { ...person, byHand: { words: 'Set Note on Oak Lane' } },
    )
    expect(await judgeLines(world, bids.module.id, m.ask, person)).toEqual({ rows: 1, calls: 1 })
    expect(verdictOf(world, line.key, rowOf('Oak Lane')).verdict).toBe('yes')
    // a line removed takes its verdicts with it
    world.text.remove(world, line.key, person)
    expect(verdictOf(world, line.key, rowOf('Harbor Mill')).verdict).toBeNull()
  })

  it('makes no call when a module has no judged lines', async () => {
    const m = model()
    expect(await judgeLines(world, bids.module.id, m.ask, person)).toEqual({ rows: 0, calls: 0 })
    expect(m.prompts).toEqual([])
  })
})
