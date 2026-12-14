// A kit's lines of a table written as text (step 3; on update, step 4's call 5): at install each
// is put in with the kit's own reading of it; on an update, a line the firm never changed takes the
// kit's new words and reading, and one it changed stays as the firm wrote it, the kit's new wording
// offered beside it, marked new, until the person takes it (✓) or dismisses it (✕). Nothing the
// firm wrote is overwritten.
import { TESTS, type TextSpec } from '@alpha/kit-sdk'
import type { Table, WriteCtx } from './shape/index.ts'
import { checkReading, type Outcome, readLine, tidy } from './text.ts'
import { checkTerm, SETS, tidyTerm } from './text-terms.ts'
import type { World } from './world.ts'

type Ask = Parameters<typeof readLine>[4]

// The kit's own reading of a line, checked by code: what it holds, or none. A line of terms reads
// as the term it sets and its value; a check, as the measured field, the test and the value.
function kitReading(
  world: World,
  t: Table,
  spec: TextSpec,
  words: string,
  values: Record<string, unknown>,
): Outcome | null {
  if (spec.sets) {
    const { term, value } = spec.sets
    const given =
      values[term] && values[value] !== undefined
        ? { field: String(values[term]), test: SETS, value: String(values[value]) }
        : null
    // the kit names its own terms: only the value is checked
    const why = given ? checkTerm(world, given, t, spec.sets, true) : 'The kit gives no reading.'
    return given && !why ? { reading: tidyTerm(world, given, t, spec.sets) } : { why: why ?? '' }
  }
  const measured = world.shape.ownTable(t.module.id, spec.measures as string)
  if (!measured) return null
  const tests = t.fields.find((f) => f.name === spec.test)?.choices ?? [...TESTS]
  const [f, test, v] = [spec.field as string, spec.test as string, spec.value as string]
  const given =
    values[f] && values[test] && values[v] !== undefined
      ? { field: String(values[f]), test: String(values[test]), value: String(values[v]) }
      : null
  const why = given ? checkReading(given, measured, spec, tests) : 'The kit gives no reading.'
  if (given && !why) return { reading: tidy(given) }
  return spec.judge
    ? { reading: { field: measured.name, test: spec.judge, value: words.trim() } }
    : { why: why ?? 'Not read yet.' }
}

// A line the kit ships, put in with its reading; one with no reading, or one that does not hold,
// is judged where the kit lets it. On an update, a line already here follows the rules above.
export function kitLine(
  world: World,
  t: Table,
  spec: TextSpec,
  key: string,
  under: string,
  words: string,
  values: Record<string, unknown>,
  suggested: boolean,
  ctx: WriteCtx,
): void {
  const was = world.text.get(key)
  // the kit put its lines under other headings: one left under a heading that is gone goes with them
  if (was && !(was.under in spec.headings) && was.reading)
    world.text.save(
      world,
      t,
      { key, under, words: was.words, whose: was.whose },
      { reading: was.reading },
      ctx,
      spec,
    )
  if (was) {
    // a line from before kits kept their words counts as the firm's when it reads differently
    const theirs = was.kitWords === null ? was.words !== words : was.words !== was.kitWords
    if (words === (was.kitWords ?? was.words)) return // the kit did not change it
    // the kit came round to the firm's own words: nothing to offer
    if (words === was.words) {
      world.text.settle(key, words)
      return
    }
    if (theirs) {
      if (was.offered !== words) world.text.offer(key, words, values)
      return
    }
  }
  const out = kitReading(world, t, spec, words, values)
  if (!out) return
  world.text.save(
    world,
    t,
    {
      key,
      under: was?.under ?? under,
      words,
      whose: was?.whose ?? (suggested ? 'assumed' : 'yours'),
      kitWords: words,
    },
    out,
    ctx,
    spec,
  )
}

// The kit's offered wording taken (✓) in place of the firm's: read by the kit's own reading, or
// fitted by the model when the kit gives none that holds; or dismissed (✕), the firm's line
// standing. Either way that wording is never offered again.
export async function settleOffer(
  world: World,
  t: Table,
  spec: TextSpec,
  key: string,
  take: boolean,
  ask: Ask,
  ctx: WriteCtx,
) {
  const l = world.text.get(key)
  if (!l?.offered) return l
  const words = l.offered
  if (take) {
    const own = kitReading(world, t, spec, words, l.offeredValues ?? {})
    const out =
      own?.reading && own.reading.test !== spec.judge
        ? own
        : await readLine(world, t, l.under, words, ask, key)
    world.text.save(world, t, { key, under: l.under, words, kitWords: words }, out, ctx)
  }
  world.text.settle(key, words)
  return world.text.get(key)
}
