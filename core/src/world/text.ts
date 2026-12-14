// A module's rules as text (the rules doc, calls 8 to 10; step 3's plan, 28 Nov). A kit marks a
// setup table as text in its module.yaml: the person writes lines under the kit's headings, and
// each line is read into one row of the table, which is only Alpha's reading of it. A line either
// is a check the module's script runs on another table's rows, or sets one of the module's terms
// (text-terms.ts; 29 Nov: terms are rules lines, never a sentence of their own). The model fits
// every line, having read the module's script; code only guards the fit, and one that fails is
// asked once more, then judged by Alpha on its own where the kit lets it (Kenil, 28 Nov: text can
// be anything).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { TESTS, type TextSpec } from '@alpha/kit-sdk'
import { config } from '../config.ts'
import type { Card } from './cards.ts'
import { all, type Db, json, now, one, parse as parseJson, run } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import type { Table, WriteCtx } from './shape/index.ts'
import { readTerm, termRow } from './text-terms.ts'
import type { World } from './world.ts'

export type { TextSpec }

// What a line was read into: the measured field, the test (one of the kit's test choices) and the
// value it measures against.
export interface Reading {
  field: string
  test: string
  value: string
}

export interface TextLine {
  key: string
  table: string
  under: string // its heading's words
  words: string
  whose: 'yours' | 'assumed'
  state: 'read' | 'unread'
  why: string | null // why it could not be read
  reading: Reading | null
  place: number
  kitWords: string | null // a kit's line: the words its kit last shipped
  offered: string | null // the kit's newer wording, waiting beside a line the firm changed
  offeredValues: Record<string, unknown> | null // the kit's own reading of it
}

// A line read, or why it could not be.
export type Outcome = { reading: Reading; why?: undefined } | { reading?: undefined; why: string }

interface LineRow {
  key: string
  table_id: string
  under: string
  words: string
  whose: 'yours' | 'assumed'
  state: 'read' | 'unread'
  why: string | null
  reading: string | null
  place: number
  kit_words: string | null
  offered: string | null
  offered_values: string | null
}

const toLine = (r: LineRow): TextLine => ({
  key: r.key,
  table: r.table_id,
  under: r.under,
  words: r.words,
  whose: r.whose,
  state: r.state,
  why: r.why,
  reading: parseJson<Reading | null>(r.reading, null),
  place: r.place,
  kitWords: r.kit_words,
  offered: r.offered,
  offeredValues: parseJson<Record<string, unknown> | null>(r.offered_values, null),
})

// How a table is written as text, when it is.
export const textSpecOf = (t: Table): TextSpec | null => t.written?.text ?? null

const lower = (s: string) => s.trim().toLowerCase()
// An amount or a number as a person writes it: $50,000, 50,000 usd, USD 50k, 1.5m, 33%. Read into
// one plain form a script parses the same way every time ($50,000, 1,500,000, 33%); none when it is
// not one.
const MONEY: [RegExp, string][] = [
  [/\$|\busd\b|\bdollars?\b/i, '$'],
  [/€|\beur\b|\beuros?\b/i, '€'],
  [/£|\bgbp\b|\bpounds?\b/i, '£'],
]
export function amountOf(v: string): string | null {
  const s = v.trim()
  const m =
    /^(?:[$£€]|usd|eur|gbp)?\s*(-?[\d,]*\.?\d+)\s*(k|m|bn|thousand|million|billion)?\s*(%|percent|usd|eur|gbp|dollars?|euros?|pounds?)?$/i.exec(
      s.replace(/^(usd|eur|gbp)\s+/i, (x) => `${x.trim()} `),
    )
  if (!m) return null
  const scale =
    { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, bn: 1e9, billion: 1e9 }[
      (m[2] ?? '').toLowerCase() as 'k'
    ] ?? 1
  const n = Number((m[1] ?? '').replace(/,/g, '')) * scale
  if (!Number.isFinite(n)) return null
  const plain = n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (/%|percent/i.test(m[3] ?? '')) return `${plain}%`
  const symbol = MONEY.find(([re]) => re.test(s))?.[1] ?? ''
  return `${symbol}${plain}`
}

const listOf = (v: string) =>
  v
    .split(/,|\bor\b|\band\b/i)
    .map((x) => x.trim())
    .filter(Boolean)

// A reading checked against the module: the field is the measured table's, the test is one the
// kit names and fits the field's kind, the value reads. Why it fails, or none.
export function checkReading(
  r: Reading,
  measured: Table,
  spec: TextSpec,
  tests: string[],
): string | null {
  if (spec.judge && r.test === spec.judge) return r.value.trim() ? null : 'Say what Alpha judges.'
  const f = measured.fields.find((x) => lower(x.name) === lower(r.field))
  if (!f) return `${measured.name} has no field ${r.field}.`
  const test = tests.find((t) => lower(t) === lower(r.test))
  if (!test) return `${spec.test} has no test ${r.test}.`
  const numeric = ['number', 'money', 'percent', 'date', 'duration'].includes(f.kind)
  if ((test === 'At most' || test === 'At least') && !numeric)
    return `${f.name} is not a number or an amount, so it is never at most or at least something.`
  if ((test === 'At most' || test === 'At least') && f.kind !== 'date' && !amountOf(r.value))
    return `${r.value} is not a number.`
  if (
    (test === 'Mentions' || test === 'Does not mention') &&
    f.kind !== 'text' &&
    f.kind !== 'notes'
  )
    return `${f.name} is not words, so it mentions nothing.`
  if ((test === 'Is one of' || test === 'Is not one of') && f.kind === 'choice') {
    const missing = listOf(r.value).filter((v) => !f.choices.some((c) => lower(c) === lower(v)))
    if (missing.length)
      return `${f.name} has no choice ${missing.join(' or ')}; it has ${f.choices.join(', ')}.`
  }
  return null
}

export class TextLines {
  private db: Db

  constructor(db: Db) {
    this.db = db
  }

  list(table: string): TextLine[] {
    return all<LineRow>(
      this.db,
      'SELECT * FROM text_lines WHERE table_id = ? ORDER BY place, made_at',
      table,
    ).map(toLine)
  }

  get(key: string): TextLine | undefined {
    const r = one<LineRow>(this.db, 'SELECT * FROM text_lines WHERE key = ?', key)
    return r ? toLine(r) : undefined
  }

  // A line kept as it was read: new, or changed in place by its key. A line read is its table's
  // row of that key; one that could not be read leaves the row as it was.
  save(
    world: World,
    t: Table,
    line: {
      key?: string | null
      under: string
      words: string
      whose?: 'yours' | 'assumed'
      kitWords?: string // the kit's own words, as it ships them
    },
    out: Outcome,
    ctx: WriteCtx,
    given?: TextSpec, // at a kit's install, before its module.yaml is in its folder
  ): TextLine {
    const spec = given ?? textSpecOf(t)
    if (!spec) throw new Refused(`${t.name} is not written as text.`)
    if (!(line.under in spec.headings))
      throw new Refused(`${t.name}'s headings are ${Object.keys(spec.headings).join(', ')}.`)
    const words = line.words.replace(/\s*\n\s*/g, ' ').trim()
    if (!words) throw new Refused('A line says something.')
    const was = line.key ? this.get(line.key) : undefined
    const key =
      was?.key ?? line.key ?? `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const at = now()
    const place =
      was?.place ??
      (one<{ n: number }>(
        this.db,
        'SELECT max(place) AS n FROM text_lines WHERE table_id = ?',
        t.id,
      )?.n ?? 0) + 1
    run(
      this.db,
      `INSERT INTO text_lines (key, table_id, under, words, whose, state, why, reading, place,
         made_by, made_at, changed_at, kit_words) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (key) DO UPDATE SET under = excluded.under, words = excluded.words,
         whose = excluded.whose, state = excluded.state, why = excluded.why,
         reading = excluded.reading, changed_at = excluded.changed_at,
         kit_words = coalesce(excluded.kit_words, text_lines.kit_words)`,
      key,
      t.id,
      line.under,
      words,
      line.whose ?? 'yours',
      out.reading ? 'read' : 'unread',
      out.why ?? null,
      out.reading ? json(out.reading) : null,
      place,
      `${ctx.actor.kind}${ctx.actor.id ? `:${ctx.actor.id}` : ''}`,
      at,
      at,
      line.kitWords ?? null,
    )
    const changed =
      !was ||
      was.words !== words ||
      was.under !== line.under ||
      JSON.stringify(was.reading) !== JSON.stringify(out.reading ?? null)
    if (out.reading)
      world.records.land(
        t.id,
        [{ key: `text:${key}`, values: rowOf(t, spec, line.under, words, out.reading) }],
        { connector: 'text', account: t.module.name },
        ctx,
      )
    // a line that reads differently has not been measured yet: what the script last found of it is
    // cleared until the script runs again (Kenil, 28 Nov); a land never writes over what a script
    // worked out, so it is cleared on its own
    const row = changed && spec.found ? world.records.byKey(t.id, `text:${key}`) : undefined
    const found = spec.found ? t.fields.find((f) => f.name === spec.found) : undefined
    if (row && found && world.records.get(row)?.record.values[found.slug] != null)
      world.records.change(
        t.id,
        [
          {
            id: row,
            values: { [found.name]: null },
            provenance: {
              kind: 'looked_up',
              source: { connector: 'text', account: t.module.name, item: `text:${key}` },
            },
          },
        ],
        ctx,
      )
    append(this.db, {
      actor: ctx.actor,
      kind: 'text_kept',
      words: `${was ? 'Changed' : 'Wrote'} a line of ${t.name}: “${words}”${out.why ? ` (not read: ${out.why})` : ''}`,
      data: { table: t.id, line: key, ...(was ? { was: was.words } : {}) },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: t.module.id,
    })
    return this.get(key) as TextLine
  }

  // The kit's newer wording of a line the firm changed, waiting beside it, with the kit's reading.
  offer(key: string, words: string, values: Record<string, unknown>): void {
    run(
      this.db,
      'UPDATE text_lines SET offered = ?, offered_values = ? WHERE key = ?',
      words,
      json(values),
      key,
    )
  }

  // The offer taken or dismissed: either way its wording is the kit's last, never offered again.
  settle(key: string, kitWords: string): void {
    run(
      this.db,
      'UPDATE text_lines SET kit_words = ?, offered = NULL, offered_values = NULL WHERE key = ?',
      kitWords,
      key,
    )
  }

  // The lines put in this order, their keys first to last.
  order(table: string, keys: string[], ctx: WriteCtx): void {
    const was = this.list(table).map((l) => l.key)
    const now_ = keys.filter((k) => was.includes(k))
    if (was.join() === now_.join()) return
    for (const [i, key] of now_.entries())
      run(
        this.db,
        'UPDATE text_lines SET place = ? WHERE key = ? AND table_id = ?',
        i + 1,
        key,
        table,
      )
    append(this.db, {
      actor: ctx.actor,
      kind: 'text_kept',
      words: 'Put the lines in another order, the most important first.',
      data: { table, was, now: now_ },
      user: ctx.user ?? null,
    })
  }

  // A line made the person's own: no longer the kit's assumption.
  yours(key: string, ctx: WriteCtx): void {
    run(this.db, "UPDATE text_lines SET whose = 'yours' WHERE key = ?", key)
    append(this.db, {
      actor: ctx.actor,
      kind: 'text_kept',
      words: `Made a line their own: “${this.get(key)?.words ?? key}”`,
      data: { line: key },
      user: ctx.user ?? null,
    })
  }

  // A line deleted, and its row with it.
  remove(world: World, key: string, ctx: WriteCtx): void {
    const l = this.get(key)
    if (!l) throw new Refused('That line is not there.')
    run(this.db, 'DELETE FROM text_lines WHERE key = ?', key)
    run(this.db, 'DELETE FROM text_judgements WHERE line_key = ?', key)
    const row = world.records.byKey(l.table, `text:${key}`)
    if (row) world.records.remove(l.table, [row], { ...ctx, anyway: true })
    append(this.db, {
      actor: ctx.actor,
      kind: 'text_kept',
      words: `Deleted a line: “${l.words}”`,
      data: { table: l.table, line: key, was: l.words, under: l.under },
      user: ctx.user ?? null,
    })
  }
}

// The row a reading is: the heading's choice, the measured field, the test, the value, the words;
// or, for a line of terms, which term it sets and to what.
function rowOf(
  t: Table,
  spec: TextSpec,
  under: string,
  words: string,
  r: Reading,
): Record<string, unknown> {
  if (spec.sets) return termRow(t, spec, words, r)
  return {
    ...(spec.heading ? { [spec.heading]: spec.headings[under] } : {}),
    [spec.field as string]: r.field,
    [spec.test as string]: r.test,
    [spec.value as string]: r.value,
    ...(spec.words ? { [spec.words]: words } : {}),
  }
}

export const FITTING_SCHEMA = {
  type: 'object',
  properties: {
    field: { type: 'string' },
    test: { type: 'string' },
    value: { type: 'string' },
    judge: { type: 'boolean' },
    why: { type: 'string' },
  },
} as const

type Ask = (prompt: string, schema: Record<string, unknown>) => Promise<{ answer: unknown }>

// The module's scripts that read this table, as the model reads them to fit a line: the code that
// runs the check decides how a line must be written to it (Kenil, 28 Nov).
function scriptsReading(t: Table): string {
  const dir = join(t.module.dir, 'scripts')
  if (!existsSync(dir)) return '(none)'
  const names = [t.name, t.key].filter(Boolean).map((x) => String(x))
  const out: string[] = []
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.(m?js|ts)$/.test(e.name)) {
        const code = readFileSync(p, 'utf8')
        if (names.some((n) => code.includes(n)))
          out.push(`// ${relative(t.module.dir, p)}\n${code}`)
      }
    }
  }
  walk(dir)
  return out.join('\n\n').slice(0, 12_000) || '(none)'
}

// A line read: the model fits it to the check the module's script runs, having read that script;
// code only guards the fit (the field is there, the test fits it, the value reads) and asks once
// more with what failed. A line no check holds is one Alpha judges on its own, from each row's own
// words, where the kit lets it (Kenil, 28 Nov: the model fits the words; saved at once).
export async function readLine(
  world: World,
  t: Table,
  under: string,
  words: string,
  ask: Ask | null,
  key: string | null = null, // the line it changes, if any
): Promise<Outcome> {
  const spec = textSpecOf(t)
  if (!spec) throw new Refused(`${t.name} is not written as text.`)
  if (spec.sets) return readTerm(world, t, under, words, ask, scriptsReading(t), key)
  const measured = world.shape.ownTable(t.module.id, spec.measures as string)
  if (!measured) throw new Refused(`${t.name} measures ${spec.measures}, which is not there.`)
  const tests = (t.fields.find((f) => f.name === spec.test)?.choices ?? [...TESTS]).filter(
    (x) => x !== spec.judge,
  )
  const judged = (why: string): Outcome =>
    spec.judge
      ? { reading: { field: spec.measures as string, test: spec.judge, value: words.trim() } }
      : { why }
  if (!ask) return judged(`Alpha could not read it as a check of ${measured.name}.`)
  const fields = measured.fields
    .filter((f) => !f.many)
    .map((f) => `- ${f.name} (${f.kind}${f.choices.length ? `: ${f.choices.join(', ')}` : ''})`)
    .join('\n')
  const script = scriptsReading(t)
  let again = ''
  for (let tries = 0; tries < 2; tries++) {
    const prompt = config
      .fitting()
      .replaceAll('{module}', t.module.name)
      .replaceAll('{under}', under)
      .replaceAll('{words}', words.trim())
      .replaceAll('{table}', measured.name)
      .replaceAll('{tests}', tests.join(', '))
      .replaceAll('{fields}', fields)
      .replaceAll('{script}', script)
      .replaceAll('{again}', again)
    const a = (await ask(prompt, FITTING_SCHEMA as never)).answer as Partial<Reading> & {
      judge?: boolean
      why?: string
    }
    if (a?.judge || !a?.field || !a.test || a.value === undefined)
      return judged(a?.why?.trim() || `No field of ${measured.name} holds it as a check.`)
    const reading = { field: a.field, test: a.test, value: String(a.value) }
    const why = checkReading(reading, measured, spec, tests)
    if (!why) return { reading: tidy(reading) }
    again = `\n\nYour last fit did not hold: ${why} Fit it again, or judge it.`
  }
  return judged(`No field of ${measured.name} holds it as a check.`)
}

// A reading's value in its plain form: an amount or a number one way, whatever way it was written.
export const tidy = (r: Reading): Reading =>
  r.test === 'At most' || r.test === 'At least' ? { ...r, value: amountOf(r.value) ?? r.value } : r

// A line on a card the person answered Keep: kept as the card showed it.
export const TEXT_LINE = 'text_line'
export function keepFromCard(world: World, card: Card, ctx: WriteCtx): void {
  const i = card.call?.input as
    | { table: string; key?: string | null; under: string; words: string; out: Outcome }
    | undefined
  const t = i ? world.shape.table(i.table) : undefined
  if (!i || !t) throw new Refused('The table that line was for is not there.')
  world.text.save(world, t, { key: i.key ?? null, under: i.under, words: i.words }, i.out, ctx)
}
