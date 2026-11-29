// A module's rules as text (step 3's plan, 28 Nov): the model fits every line, having read the
// module's script; code guards each fit, asks once more with what failed, then Alpha judges it on
// its own; a line read is its table's row. The model is a stub here: tests never call it.
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { install, update } from '../modules/kits/index.ts'
import type { Table } from './shape/index.ts'
import { checkReading, readLine, textSpecOf } from './text.ts'
import { settleOffer } from './text-kit.ts'
import { World } from './world.ts'

const BIDS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits', 'bids')
let home: string
let world: World
let person: { actor: { kind: 'person'; id: string }; user: string }
let criteria: Table
let bids: Table

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-text-'))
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

// A stub model: answers in turn, and keeps every prompt it was given.
function model(...answers: unknown[]) {
  const prompts: string[] = []
  return {
    prompts,
    ask: async (prompt: string) => {
      prompts.push(prompt)
      return { answer: answers[prompts.length - 1] }
    },
  }
}
const FITS = 'A bid fits when'

describe('a line of rules', () => {
  it('is fitted by the model, having read the module’s script and the measured fields', async () => {
    const m = model({ field: 'Price', test: 'At most', value: '50,000 usd' })
    const out = await readLine(world, criteria, FITS, 'Price is at most 50,000 usd', m.ask)
    expect(out.reading).toEqual({ field: 'Price', test: 'At most', value: '$50,000' })
    expect(m.prompts).toHaveLength(1)
    expect(m.prompts[0]).toContain('“Price is at most 50,000 usd”')
    expect(m.prompts[0]).toContain('- Price (money)')
    expect(m.prompts[0]).toContain("alpha.rows.list('Bid criteria')") // the script itself
    expect(m.prompts[0]).not.toContain('Alpha judges,') // judging is not one of its tests
  })

  it('is checked against the module, whatever the model said', () => {
    const spec = textSpecOf(criteria)
    if (!spec) throw new Error('Bid criteria is text')
    const tests = criteria.fields.find((f) => f.name === 'Test')?.choices ?? []
    expect(
      checkReading(
        { field: 'Region', test: 'Is one of', value: 'Ohio, Illinois' },
        bids,
        spec,
        tests,
      ),
    ).toMatch(/Region has no choice Illinois/)
    expect(
      checkReading({ field: 'Region', test: 'At most', value: '3' }, bids, spec, tests),
    ).toMatch(/not a number or an amount/)
    expect(
      checkReading({ field: 'Distance', test: 'At most', value: '3' }, bids, spec, tests),
    ).toMatch(/Bids has no field Distance/)
  })

  it('a fit that does not hold is asked once more with why, then judged', async () => {
    const twice = model(
      { field: 'Region', test: 'Is one of', value: 'Chicago' },
      { field: 'Region', test: 'Is one of', value: 'Ohio' },
    )
    const fixed = await readLine(world, criteria, FITS, 'Bids in Ohio', twice.ask)
    expect(twice.prompts[1]).toMatch(/did not hold: Region has no choice Chicago/)
    expect(fixed.reading).toEqual({ field: 'Region', test: 'Is one of', value: 'Ohio' })
    // a fit that fails twice is never used as a check: Alpha judges it instead
    const stretched = model(
      { field: 'Region', test: 'Is one of', value: 'Chicago' },
      { field: 'Region', test: 'Is one of', value: 'Chicago' },
    )
    const out = await readLine(world, criteria, FITS, 'Bids near Chicago', stretched.ask)
    expect(stretched.prompts).toHaveLength(2)
    expect(out.reading?.test).toBe('Alpha judges')
  })

  it('no check holds is saved at once as one Alpha judges on its own', async () => {
    const m = model({ judge: true, why: 'No field of Bids holds a distance.' })
    const out = await readLine(world, criteria, FITS, 'Prefer bids near Chicago', m.ask)
    expect(out).toEqual({
      reading: { field: 'Bids', test: 'Alpha judges', value: 'Prefer bids near Chicago' },
    })
    const l = world.text.save(
      world,
      criteria,
      { under: FITS, words: 'Prefer bids near Chicago' },
      out,
      person,
    )
    expect(l.state).toBe('read')
    expect(world.records.list(criteria.id)).toHaveLength(2)
    // with no model to fit it, a line is judged too
    expect((await readLine(world, criteria, FITS, 'Price under 40k', null)).reading?.test).toBe(
      'Alpha judges',
    )
  })

  it('the kit ships is landed at install with the kit’s own reading, as its row', () => {
    const [line] = world.text.list(criteria.id)
    expect(line).toMatchObject({ words: 'Price is at most $50,000', state: 'read', whose: 'yours' })
    expect(world.records.list(criteria.id).map((r) => r.values)).toEqual([
      expect.objectContaining({
        need: 'Must have',
        measures: 'Price',
        test: 'At most',
        value: '$50,000',
      }),
    ])
  })

  it('changed, takes its row along; deleted, its row goes', async () => {
    const [line] = world.text.list(criteria.id)
    const m = model({ field: 'Price', test: 'At most', value: '$40,000' })
    const out = await readLine(world, criteria, FITS, 'Price is at most $40,000', m.ask)
    world.text.save(
      world,
      criteria,
      { key: line?.key ?? null, under: 'A bid fits when', words: 'Price is at most $40,000' },
      out,
      person,
    )
    expect(world.records.list(criteria.id).map((r) => r.values.value)).toEqual(['$40,000'])
    // what the script found of a line is cleared once the line reads differently
    const row = world.records.ids(criteria.id)[0] as string
    world.records.change(
      criteria.id,
      [
        {
          id: row,
          values: { 'Last measure': '3 pass, 1 fail' },
          provenance: { kind: 'computed', source: { formula: 'Measure the bids' } },
        },
      ],
      { actor: { kind: 'system', id: 'run' } },
    )
    expect(world.records.list(criteria.id)[0]?.values.last_measure).toBe('3 pass, 1 fail')
    const same = {
      key: line?.key ?? null,
      under: 'A bid fits when',
      words: 'Price is at most $40,000',
    }
    world.text.save(world, criteria, same, out, person)
    expect(world.records.list(criteria.id)[0]?.values.last_measure).toBe('3 pass, 1 fail')
    const lower = await readLine(
      world,
      criteria,
      FITS,
      'Price is at most $30,000',
      model({ field: 'Price', test: 'At most', value: '$30,000' }).ask,
    )
    world.text.save(world, criteria, { ...same, words: 'Price is at most $30,000' }, lower, person)
    expect(world.records.list(criteria.id)[0]?.values.last_measure ?? null).toBeNull()
    world.text.remove(world, line?.key as string, person)
    expect(world.text.list(criteria.id)).toEqual([])
    expect(world.records.list(criteria.id)).toEqual([])
  })
})

describe('a kit’s lines on its update', () => {
  const BIDS_2 = join(BIDS, '..', 'bids-2')
  it('replaces a line the firm never changed, and offers its new wording beside one it did', async () => {
    const [price] = world.text.list(criteria.id)
    if (!price) throw new Error('the kit ships its price line')
    const out = await readLine(
      world,
      criteria,
      FITS,
      'Price is at most $40,000',
      model({ field: 'Price', test: 'At most', value: '$40,000' }).ask,
    )
    world.text.save(
      world,
      criteria,
      { key: price.key, under: price.under, words: 'Price is at most $40,000' },
      out,
      person,
    )
    await update(world, 'Bids', BIDS_2, person)
    const lines = world.text.list(criteria.id)
    const region = lines.find((l) => /Region/.test(l.words))
    const mine = world.text.get(price.key)
    expect(region).toMatchObject({ state: 'read', kitWords: region?.words })
    expect(region?.reading).toEqual({ field: 'Region', test: 'Is one of', value: 'Ohio, Texas' })
    expect(mine).toMatchObject({
      words: 'Price is at most $40,000',
      offered: 'Price is at most $60,000',
    })
    // ✕ keeps the firm's, and the same wording is not offered again
    await settleOffer(
      world,
      criteria,
      textSpecOf(criteria) as never,
      price.key,
      false,
      null,
      person,
    )
    expect(world.text.get(price.key)).toMatchObject({
      words: 'Price is at most $40,000',
      offered: null,
    })
    await update(world, 'Bids', BIDS_2, person)
    expect(world.text.get(price.key)?.offered).toBeNull()
  })

  it('takes the offered wording in the firm’s line’s place on ✓, by the kit’s own reading', async () => {
    const [price] = world.text.list(criteria.id)
    if (!price) throw new Error('the kit ships its price line')
    const out = await readLine(
      world,
      criteria,
      FITS,
      'Price under 40k',
      model({ field: 'Price', test: 'At most', value: '$40,000' }).ask,
    )
    world.text.save(
      world,
      criteria,
      { key: price.key, under: price.under, words: 'Price under 40k' },
      out,
      person,
    )
    await update(world, 'Bids', BIDS_2, person)
    const taken = await settleOffer(
      world,
      criteria,
      textSpecOf(criteria) as never,
      price.key,
      true,
      null,
      person,
    )
    expect(taken).toMatchObject({ words: 'Price is at most $60,000', offered: null })
    expect(taken?.reading).toEqual({ field: 'Price', test: 'At most', value: '$60,000' })
  })
})

describe('a line of terms', () => {
  it('the kit ships is landed as its row of terms, the term and its value', () => {
    const terms = world.shape.table('Bid terms') as Table
    expect(world.text.list(terms.id).map((l) => [l.words, l.reading])).toEqual([
      ['We charge a fee of 2%', { field: 'Fee', test: 'Sets', value: '2' }],
      ['We take a deposit of 10%', { field: 'Deposit', test: 'Sets', value: '10' }],
    ])
    expect(world.records.list(terms.id).map((r) => [r.values.term, r.values.value])).toEqual([
      ['Fee', 2],
      ['Deposit', 10],
    ])
  })

  it('is fitted by the model to a term the script reads; one no term holds stays unread', async () => {
    const terms = world.shape.table('Bid terms') as Table
    const [fee] = world.text.list(terms.id)
    const m = model({ field: 'fee', value: '3 percent' })
    const out = await readLine(
      world,
      terms,
      'Terms',
      'Our fee is now three percent',
      m.ask,
      fee?.key ?? null,
    )
    expect(out.reading).toEqual({ field: 'Fee', test: 'Sets', value: '3' })
    expect(m.prompts[0]).toContain('Fee, Deposit')
    const stretched = model(
      { field: 'Commission', value: '5' },
      { field: 'Commission', value: '5' },
    )
    const no = await readLine(world, terms, 'Terms', 'We take a 5% commission', stretched.ask)
    expect(stretched.prompts[1]).toMatch(/has no term Commission/)
    expect(no.reading).toBeUndefined()
    expect(no.why).toMatch(/sets none of Bid terms/)
    // a term another line sets is that line's to change
    const twice = await readLine(
      world,
      terms,
      'Terms',
      'We charge 4% as our fee',
      model({ field: 'Fee', value: '4' }).ask,
    )
    expect(twice.why).toMatch(/Fee is set by “We charge a fee of 2%”/)
    const same = await readLine(
      world,
      terms,
      'Terms',
      'We charge 4% as our fee',
      model({ field: 'Fee', value: '4' }).ask,
      fee?.key ?? null,
    )
    expect(same.reading).toEqual({ field: 'Fee', test: 'Sets', value: '4' })
  })
})

describe('a kit whose install fails', () => {
  it('leaves no folder behind for its module', async () => {
    const other = await World.open(join(home, 'tenants', 't_clash'))
    try {
      const me = other.owner('Kenil')
      const ctx = { actor: { kind: 'person' as const, id: me.id }, user: me.id }
      const m = other.shape.makeModule('Elsewhere', ctx)
      other.shape.makeTable(m.id, 'Bid criteria', [{ name: 'Name', kind: 'text' }], ctx)
      await expect(install(other, BIDS, ctx)).rejects.toThrow(/already a table called Bid criteria/)
      expect(existsSync(join(other.paths.modules, 'bids'))).toBe(false)
      expect(other.shape.module('Bids')).toBeUndefined()
    } finally {
      other.close()
    }
  })
})
