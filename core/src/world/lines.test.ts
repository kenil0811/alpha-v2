// The firm's lines changed where they show (step 2's plan, 28 Nov): a boundary rewritten and saved
// over the old one, its side picked, deleted and brought back; How to work's two files read in once.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Refused } from './kinds.ts'
import { bringBack, removeLine, setSide } from './rule-edits.ts'
import type { RuleSpec } from './rules.ts'
import { World } from './world.ts'

let home: string
let world: World
let person: { actor: { kind: 'person'; id: string }; user: string }
const places = { module: null, agent: null, user: null, automation: null }
const outside: RuleSpec = {
  ...places,
  side: 'never',
  covers: { does: ['send'], to: { outside: ['example.com'] } },
  said: null,
}

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-lines-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  const owner = world.owner('Kenil')
  person = { actor: { kind: 'person', id: owner.id }, user: owner.id }
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('a boundary changed on its line', () => {
  it('rewritten, is saved over the old one: its id, switch and uses stay', () => {
    const r = world.rules.save(outside, person)
    world.rules.used(r, 'Refused: a send.', person, true)
    world.rules.switch(r.id, false, person)
    const after = world.rules.save({ ...outside, side: 'ask', replaces: r.id }, person)
    expect(after.id).toBe(r.id)
    expect(world.rules.list()).toHaveLength(1)
    const now = world.rules.get(r.id)
    expect(now).toMatchObject({ side: 'ask', uses: 1 })
    expect(now?.offAt).not.toBeNull()
    expect(world.lines({ kinds: ['rule_saved'] }).at(-1)?.words).toBe(
      `Changed a boundary: “${r.words}” is now “${now?.words}”`,
    )
    expect(() => world.rules.save({ ...outside, replaces: 'rule_gone' }, person)).toThrow(Refused)
  })

  it('has its side picked at once, and Ask first never on a plain read', () => {
    const r = world.rules.save(outside, person)
    setSide(world.db, r, 'may', (s) => world.rules.describe(s), person)
    expect(world.rules.get(r.id)?.words).toBe(
      'Alpha may send to an address outside example.com, anywhere in Alpha without asking.',
    )
    const read = world.rules.save(
      { ...places, side: 'never', covers: { does: ['read'] }, said: null },
      person,
    )
    expect(() => setSide(world.db, read, 'ask', (s) => world.rules.describe(s), person)).toThrow(
      /never holds up a plain read/,
    )
    expect(() =>
      setSide(world.db, r, 'never', (s) => world.rules.describe(s), { actor: { kind: 'alpha' } }),
    ).toThrow(Refused)
  })

  it('deleted, is gone from the gates and comes back as it was', () => {
    const r = world.rules.save(outside, person)
    removeLine(world.db, r.id, person)
    expect(world.rules.get(r.id)).toBeUndefined()
    bringBack(world.db, r.id, person)
    expect(world.rules.get(r.id)).toMatchObject({ id: r.id, side: 'never', words: r.words })
  })
})

describe('How to work', () => {
  it('lives beside the boundaries, never judged as one, each line kept once', () => {
    const l = world.how.keep('Write dates as 3 Dec', { user: null }, person)
    expect(world.how.keep('Write dates as 3 Dec', { user: null }, person).id).toBe(l.id)
    world.how.keep('Key insights are three bullets', { module: 'm_x' }, person)
    expect(world.how.list({ user: null }).map((x) => x.words)).toEqual(['Write dates as 3 Dec'])
    expect(world.how.list({ module: 'm_x' })).toHaveLength(1)
    expect(world.rules.list()).toEqual([])
    expect(world.rules.inForce().everyone).toEqual([])
  })

  it('reads the two files of before in once, headings kept, and leaves them as they were', async () => {
    const dir = join(home, 'tenants', 't_files', 'instructions')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'everyone.md'), '# Standing instructions\n\n- Dates as 3 Dec\n')
    writeFileSync(
      join(dir, 'u_1.md'),
      '# Standing instructions\n\n- Short bullets\n\n## About you\n\n- Works alone\n',
    )
    const w = await World.open(join(home, 'tenants', 't_files'))
    try {
      expect(w.how.list().map((l) => [l.user, l.words, l.heading])).toEqual([
        [null, 'Dates as 3 Dec', null],
        ['u_1', 'Short bullets', null],
        ['u_1', 'Works alone', 'About you'],
      ])
      expect(w.how.readIn(dir, { actor: { kind: 'system' } })).toBe(0) // once
    } finally {
      w.close()
    }
  })
})
