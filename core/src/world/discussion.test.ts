// A row's discussion (A8): each line said, changed, removed or brought back is one journal line
// with the line as it was and is, Revert puts it back, a list reads how many lines a row has and
// who spoke last, and the lines go for good only with their row.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { all } from './db.ts'
import { lines } from './journal.ts'
import { expire, revert } from './records/index.ts'
import { World } from './world.ts'

const alpha = { kind: 'alpha' as const }
let home: string
let world: World
let row: string
let kenil: { actor: { kind: 'person'; id: string }; user: string }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-discussion-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  const owner = world.owner('Kenil')
  kenil = { actor: { kind: 'person', id: owner.id }, user: owner.id }
  const m = world.shape.makeModule('Workspace', { actor: alpha })
  const t = world.shape.makeTable(m.id, 'Issues', [{ name: 'Title', kind: 'text' }], {
    actor: alpha,
  })
  ;[row] = world.records.add(
    t.id,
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

describe("a row's discussion", () => {
  it('keeps who said each line and when, one journal line each, oldest first', () => {
    world.discussion.say(row, 'Found it. The page posts the payment again.', kenil)
    world.discussion.say(row, 'Fix is in testing.', { actor: { kind: 'alpha', id: 'ag_x' } })
    const said = world.discussion.list(row)
    expect(said.map((s) => [s.by.kind, s.words])).toEqual([
      ['person', 'Found it. The page posts the payment again.'],
      ['alpha', 'Fix is in testing.'],
    ])
    expect(world.sayerName(said[0]?.by ?? { kind: 'person', id: null })).toBe('Kenil')
    const ls = lines(world.db, { kinds: ['discussed'] })
    expect(ls.map((l) => l.words)).toEqual([
      'Kenil on Payment taken twice: Found it. The page posts the payment again.',
      'Alpha on Payment taken twice: Fix is in testing.',
    ])
    expect(world.discussion.summary([row]).get(row)).toMatchObject({
      count: 2,
      last: { kind: 'alpha' },
    })
  })

  it('lets anyone change or remove a line, and brings a removed one back', () => {
    const s = world.discussion.say(row, 'Friday?', kenil)
    const other = { actor: { kind: 'person' as const, id: 'u_cofounder' }, user: 'u_cofounder' }
    world.discussion.change(s.id, 'Can we tell them by Friday?', other)
    expect(world.discussion.get(s.id)).toMatchObject({
      words: 'Can we tell them by Friday?',
      changedBy: 'u_cofounder',
    })
    world.discussion.remove(s.id, other)
    expect(world.discussion.list(row)).toEqual([])
    world.discussion.back(s.id, kenil)
    expect(world.discussion.list(row).map((x) => x.words)).toEqual(['Can we tell them by Friday?'])
    expect(() => world.discussion.say(row, '   ', kenil)).toThrow(/Say something/)
  })

  it('is put back by Revert: a line said goes, a line changed or removed is as it was', () => {
    const s = world.discussion.say(row, 'First words', kenil)
    const said = lines(world.db, { kinds: ['discussed'] })[0]
    world.discussion.change(s.id, 'Second words', kenil)
    const changed = lines(world.db, { kinds: ['discussion_changed'] })[0]
    revert(world.records, { line: changed?.id ?? 0 }, kenil, 'the change')
    expect(world.discussion.get(s.id)?.words).toBe('First words')
    world.discussion.remove(s.id, kenil)
    const removed = lines(world.db, { kinds: ['discussion_removed'] })[0]
    revert(world.records, { line: removed?.id ?? 0 }, kenil, 'the removal')
    expect(world.discussion.get(s.id)?.words).toBe('First words')
    const r = revert(world.records, { line: said?.id ?? 0 }, kenil, 'the line')
    expect(r.words).toMatch(/line of a discussion/)
    expect(world.discussion.list(row)).toEqual([])
  })

  it('goes with its row to the trash, comes back with it, and goes for good only with it', () => {
    world.discussion.say(row, 'Still here?', kenil)
    const t = world.records.tableOf(row)
    const n = world.records.remove(t?.id ?? '', [row], kenil)
    expect(n).toBe(1)
    expect(world.discussion.list(row)).toEqual([])
    const removal = lines(world.db, { kinds: ['removed'] }).at(-1)
    revert(world.records, { line: removal?.id ?? 0 }, kenil, 'the removal')
    expect(world.discussion.list(row).map((s) => s.words)).toEqual(['Still here?'])
    world.records.remove(t?.id ?? '', [row], kenil)
    expire(world.records, 30, new Date(Date.now() + 40 * 86_400_000))
    expect(all(world.db, 'SELECT 1 FROM row_says')).toEqual([])
  })
})
