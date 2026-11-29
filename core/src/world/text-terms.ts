// A module's terms as lines among its rules (29 Nov, Kenil: "fold terms into rules"): a line such
// as "We charge a fee of 2%" sets one of the terms the module's script reads (Fee) to a value (2).
// The model fits each line with the script in front of it (config/fitting-terms.md); code checks
// the term is one the table knows and the value suits its field, asks once more with what failed,
// and a line no term holds is kept unread, saying why. The line is its table's row of terms.
import { config } from '../config.ts'
import { Refused } from './kinds.ts'
import type { Table } from './shape/index.ts'
import { amountOf, type Outcome, type Reading, type TextSpec } from './text.ts'
import type { World } from './world.ts'

// The test a term's reading carries: it sets the term to the value.
export const SETS = 'Sets'

type Ask = (prompt: string, schema: Record<string, unknown>) => Promise<{ answer: unknown }>
type Sets = NonNullable<TextSpec['sets']>

const lower = (s: string) => s.trim().toLowerCase()
const NUMERIC = ['number', 'percent', 'money']

// The terms a table knows: its term field's choices, or the terms its rows already set.
export function termsOf(world: World, t: Table, sets: Sets): string[] {
  const f = t.fields.find((x) => x.name === sets.term)
  if (f?.kind === 'choice' && f.choices.length) return f.choices
  const seen = f ? world.records.list(t.id).map((r) => r.values[f.slug]) : []
  return [...new Set(seen.filter((v): v is string => typeof v === 'string' && !!v))]
}

// A term's reading checked: the term is one the table knows (a kit's own line names its own term),
// the value suits its field.
export function checkTerm(
  world: World,
  r: Reading,
  t: Table,
  sets: Sets,
  kits = false,
): string | null {
  const terms = termsOf(world, t, sets)
  if (!kits && !terms.some((x) => lower(x) === lower(r.field)))
    return `${t.name} has no term ${r.field}; its terms are ${terms.join(', ') || 'none yet'}.`
  const f = t.fields.find((x) => x.name === sets.value)
  if (f && NUMERIC.includes(f.kind) && !amountOf(r.value)) return `${r.value} is not a number.`
  if (!r.value.trim()) return 'Say what the term is set to.'
  return null
}

// A term's reading in its plain form: the term as the table spells it, a number as a number.
export function tidyTerm(world: World, r: Reading, t: Table, sets: Sets): Reading {
  const term = termsOf(world, t, sets).find((x) => lower(x) === lower(r.field)) ?? r.field
  const f = t.fields.find((x) => x.name === sets.value)
  const plain =
    f && NUMERIC.includes(f.kind)
      ? (amountOf(r.value) ?? r.value).replace(/[^0-9.-]/g, '')
      : r.value
  return { field: term, test: SETS, value: plain }
}

// The row a term's reading is: which term, its value (a number where the field is one), the words.
export function termRow(t: Table, spec: TextSpec, words: string, r: Reading) {
  const sets = spec.sets as Sets
  const f = t.fields.find((x) => x.name === sets.value)
  const value = f && NUMERIC.includes(f.kind) ? Number(r.value) : r.value
  return {
    [sets.term]: r.field,
    [sets.value]: value,
    ...(spec.words ? { [spec.words]: words } : {}),
  }
}

const SCHEMA = {
  type: 'object',
  properties: { field: { type: 'string' }, value: { type: 'string' }, why: { type: 'string' } },
} as const

// A line of terms read: the model fits it to a term the script reads; code guards the fit, and a
// term another line already sets is that line's to change, never set twice.
export async function readTerm(
  world: World,
  t: Table,
  under: string,
  words: string,
  ask: Ask | null,
  script: string,
  key: string | null = null,
): Promise<Outcome> {
  const sets = t.written?.text?.sets
  if (!sets) throw new Refused(`${t.name} sets no terms.`)
  const terms = termsOf(world, t, sets)
  if (!ask) return { why: `Alpha could not read it as one of ${t.name}'s terms.` }
  const kind = t.fields.find((x) => x.name === sets.value)?.kind ?? 'text'
  let again = ''
  for (let tries = 0; tries < 2; tries++) {
    const prompt = config
      .fittingTerms()
      .replaceAll('{module}', t.module.name)
      .replaceAll('{under}', under)
      .replaceAll('{words}', words.trim())
      .replaceAll('{table}', t.name)
      .replaceAll('{terms}', terms.join(', ') || '(none yet)')
      .replaceAll('{kind}', kind)
      .replaceAll('{script}', script)
      .replaceAll('{again}', again)
    const a = (await ask(prompt, SCHEMA as never)).answer as {
      field?: string
      value?: unknown
      why?: string
    }
    if (!a?.field || a.value === undefined || a.value === null)
      return { why: a?.why?.trim() || `It sets none of ${t.name}'s terms.` }
    const reading = { field: a.field, test: SETS, value: String(a.value) }
    const why = checkTerm(world, reading, t, sets)
    if (!why) {
      const fit = tidyTerm(world, reading, t, sets)
      const other = world.text
        .list(t.id)
        .find((l) => l.key !== key && l.reading?.test === SETS && l.reading.field === fit.field)
      return other
        ? { why: `${fit.field} is set by “${other.words}”: change that line instead.` }
        : { reading: fit }
    }
    again = `\n\nYour last fit did not hold: ${why} Fit it again, or say why it sets none.`
  }
  return { why: `It sets none of ${t.name}'s terms.` }
}
