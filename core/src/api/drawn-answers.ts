// The answers tab Alpha draws on a row (the kit format's A tab Alpha draws): the questions a form
// asks as one list, each with what goes in, whether the form would take it, and whether it is one of
// the person's defaults or new for this row. Their yes does not go through while one of them is
// missing or does not fit, from whichever door it is given (docs/rules.md, W18).
import { type Drawn, triggersOf } from '@alpha/kit-sdk'
import { automations } from '../modules/automations.ts'
import { askedOf, STEP_ASKS } from '../modules/runs/asks.ts'
import type { Card } from '../world/cards.ts'
import { all } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Field, Table } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import type { DrawnAnswer, DrawnAnswers, RowAsk } from './ask-types.ts'
import { type Takes, takesOf, unfit } from './takes.ts'

export type Got = NonNullable<ReturnType<World['records']['get']>>
export const same = (a: string, b: string | null | undefined) =>
  a.toLowerCase() === b?.toLowerCase()
export const fieldOf = (t: Table, name: string | undefined): Field | undefined =>
  name ? t.fields.find((f) => same(f.key ?? f.name, name) || same(f.name, name)) : undefined
export const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

// A button of a module's rows that takes the person's words, by its name.
export function askOn(world: World, module: string, button: string | undefined): RowAsk | null {
  if (!button) return null
  for (const a of automations(world, module))
    for (const t of triggersOf(a.trigger))
      if ('row' in t && t.words && same(t.button, button))
        return { automation: a.id, label: t.button, box: t.words }
  return null
}

// Two questions that read the same once their marks and case are gone.
const bare = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const alike = (a: string, b: string) => !!bare(a) && bare(a) === bare(b)

// The table whose rows are part of this one, and the rows of it that are.
export function partRows(world: World, got: Got, name: string | undefined) {
  const part = world.shape
    .partsOf(got.table.id)
    .find((p) => same(p.table.key ?? p.table.name, name) || same(p.table.name, name))
  const t = part?.table
  const rel = t?.fields.find((f) => f.id === part?.field)
  const rows = t
    ? world.records
        .list(t.id)
        .filter((r) => rel && [r.values[rel.slug]].flat().includes(got.record.id))
    : []
  return { t, rel, rows }
}

// The cards that wait for the person at a workflow's step, with the row each is about.
function waitingAsks(world: World): { card: Card; row: string; step: string; fills: boolean }[] {
  return all<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?`,
    STEP_ASKS,
  ).flatMap(({ id }) => {
    const card = world.cards.get(id)
    const asked = card ? askedOf(card) : null
    return card && asked ? [{ card, row: asked.row, step: asked.step, fills: !!asked.fills }] : []
  })
}

// The table the defaults are in, as the row's module or one it stands on has it, and its two fields.
function defaultsOf(world: World, module: string, d: Drawn) {
  const of = d.defaults
  const t = of
    ? world.shape
        .tables(module)
        .find((x) => same(x.key ?? x.name, of.table) || same(x.name, of.table))
    : undefined
  const question = t && fieldOf(t, of?.question)
  const answer = t && fieldOf(t, of?.answer)
  if (!t || !question || !answer) return null
  return {
    t,
    question,
    answer,
    rows: world.records.list(t.id).map((r) => ({
      id: r.id,
      question: text(r.values[question.slug]),
      answer: text(r.values[answer.slug]),
    })),
  }
}

export function answersOn(world: World, got: Got, d: Drawn, over: boolean): DrawnAnswers {
  const { t, rel, rows } = partRows(world, got, d.part)
  const say = (r: (typeof rows)[number], name: string | undefined) => {
    const f = t && fieldOf(t, name)
    return f ? text(r.values[f.slug]) : ''
  }
  const said = t && fieldOf(t, d.fills?.answer)
  const asks = over ? [] : waitingAsks(world)
  const known = defaultsOf(world, got.table.module.id, d)
  const kind = d.document
  const doc = kind
    ? world.rowFiles(got.record.id).find((x) => x.kind && same(x.kind, kind))?.file
    : undefined
  const items = rows.map((r): DrawnAnswer => {
    const name = say(r, d.fills?.question)
    const takes = takesOf(say(r, d.fills?.takes), say(r, d.fills?.rule), say(r, d.fills?.choices))
    const own = takes.kind === 'file' || takes.kind === 'site'
    const words = say(r, d.fills?.answer)
    const typed = !!said && r.provenance[said.slug]?.kind === 'stated'
    const isNew = Object.entries(d.fills?.new ?? {}).some(([f, any]) =>
      any.some((v) => same(v, say(r, f))),
    )
    const was = known ? defaultFor(known.rows, name, say(r, d.defaults?.same)) : undefined
    const held = !!was && alike(was.answer, words)
    const from =
      own || !words || !known
        ? null
        : held
          ? 'defaults'
          : typed && was
            ? 'changed'
            : typed || isNew
              ? 'new'
              : 'defaults'
    // the question it waits on: the row one of its relations names, asked of the person
    const on = (t as Table).fields
      .filter((f) => f.kind === 'relation' && f !== rel)
      .flatMap((f) => [r.values[f.slug] ?? []].flat().map(String))
    const ask = asks.find((a) => a.fills && on.includes(a.row))
    return {
      row: r.id,
      name,
      field: said?.name ?? '',
      words,
      needed: !d.fills?.needed || !same('no', say(r, d.fills.needed)),
      takes: takes.kind,
      options: takes.options,
      says: takes.says,
      wrong: over ? null : unfit(takes, words),
      from,
      savable: from === 'new' || from === 'changed',
      file:
        takes.kind === 'file' && doc ? { hash: doc.hash, name: doc.name, kind: kind ?? '' } : null,
      link: takes.link,
      asks: ask && !words ? askOf(world, got, ask.card, ask.row) : null,
    }
  })
  const first = (a: DrawnAnswer) => !over && holdsBack(a)
  const review = asks.find(
    (a) => !a.fills && a.row === got.record.id && d.asks.some((s) => same(s, a.step)),
  )
  const asked = review ? askedOf(review.card) : null
  return {
    as: 'answers',
    table: t?.id ?? '',
    items: [...items.filter(first), ...items.filter((a) => !first(a))],
    waits: items.filter(first).length,
    defaults: known?.t.name ?? null,
    over,
    rewrite: over ? null : askOn(world, got.table.module.id, d.rewrite),
    yes:
      review && asked ? { card: review.card.id, label: asked.yes, sites: asked.sites ?? [] } : null,
  }
}

// Not answered though the form needs it, or not what the form takes: their yes waits for it.
const holdsBack = (a: DrawnAnswer) =>
  !!a.wrong || (a.needed && !a.words && a.takes !== 'site' && !(a.takes === 'file' && a.file))

// The default behind an answer: the one it names as its own, else the one that asks the same.
const defaultFor = <R extends { question: string }>(rows: R[], name: string, is: string) =>
  rows.find((r) => alike(r.question, is)) ?? rows.find((r) => alike(r.question, name))

// A question of its own: the answers to press, the tick beside it, and who else waits on it.
function askOf(world: World, got: Got, card: Card, question: string): DrawnAnswer['asks'] {
  const q = world.records.get(question)
  const asked = askedOf(card)
  if (!q || !asked) return null
  const ticks = asked.ticks ? q.table.fields.find((f) => f.id === asked.ticks) : undefined
  const others = q.table.fields
    .filter((f) => f.kind === 'relation' && f.relatesTo === got.table.id)
    .flatMap((f) => [q.record.values[f.slug] ?? []].flat().map(String))
    .filter((id) => id !== got.record.id)
  return {
    card: card.id,
    options: card.options.filter((o) => o !== asked.no),
    tick: ticks
      ? {
          table: q.table.id,
          row: question,
          field: ticks.name,
          on: !/^no$/i.test(text(q.record.values[ticks.slug])),
        }
      : null,
    also: new Set(others).size,
  }
}

// Save as default: the answer on one row of the part kept in the table of defaults, over the one it
// was taken from or that asks the same, else as a new one. The person's own word, taken back as any
// change of theirs is. What was done, in words.
export function keepDefault(world: World, got: Got, d: Drawn, part: string, user: string): string {
  const known = defaultsOf(world, got.table.module.id, d)
  const { t, rows } = partRows(world, got, d.part)
  const r = rows.find((x) => x.id === part)
  if (!known || !t || !r) throw new Refused('That answer is not there any more.', 'gone')
  const say = (name: string | undefined) => text(r.values[fieldOf(t, name)?.slug ?? ''])
  const name = say(d.fills?.question)
  const words = say(d.fills?.answer).trim()
  if (!words) throw new Refused('There is no answer to save yet.')
  const was = defaultFor(known.rows, name, say(d.defaults?.same))
  const ctx = { actor: { kind: 'person' as const, id: user }, user }
  const sets = d.defaults?.sets ?? {}
  if (was)
    world.records.change(
      known.t.id,
      [
        {
          id: was.id,
          values: { [known.answer.name]: words, ...sets },
          provenance: { kind: 'stated' },
        },
      ],
      { ...ctx, byHand: { words: `Saved as your default for “${was.question}”: ${words}` } },
    )
  else
    world.records.add(
      known.t.id,
      [
        {
          values: { [known.question.name]: name, [known.answer.name]: words, ...sets },
          provenance: { kind: 'stated' },
        },
      ],
      { ...ctx, byHand: {} },
    )
  return was && !alike(was.question, name)
    ? `Saved in ${known.t.name}, for “${was.question}”.`
    : `Saved in ${known.t.name}.`
}

// The answers tabs of a module, each with the table its rows are in.
const answerTabs = (world: World, module: string): { table: string; d: Drawn }[] =>
  all<{ draws: string; table_id: string }>(
    world.db,
    'SELECT draws, table_id FROM tabs WHERE module_id = ? AND draws IS NOT NULL',
    module,
  )
    .map((t) => ({ table: t.table_id, d: JSON.parse(t.draws) as Drawn }))
    .filter(({ d }) => d.as === 'answers')

// Why the person's answer on a step's card cannot go through yet: their yes while an answer of the
// form is missing or does not fit, or an answer no form that asks it would take.
export function whyNot(world: World, card: Card, answer: string): string | null {
  const asked = askedOf(card)
  const got = asked ? world.records.get(asked.row) : undefined
  if (!asked || !got) return null
  const tabs = answerTabs(world, got.table.module.id)
  if (asked.fills) {
    for (const { table, d } of tabs) {
      const t = world.shape.table(table)
      const part =
        t && world.shape.partsOf(t.id).find((p) => same(p.table.key ?? p.table.name, d.part))
      if (!part) continue
      const names = part.table.fields.filter(
        (f) => f.kind === 'relation' && f.relatesTo === got.table.id,
      )
      const say = (values: Record<string, unknown>, name: string | undefined) =>
        text(values[fieldOf(part.table, name)?.slug ?? ''])
      for (const r of world.records.list(part.table.id)) {
        if (!names.some((f) => [r.values[f.slug] ?? []].flat().includes(asked.row))) continue
        const takes: Takes = takesOf(
          say(r.values, d.fills?.takes),
          say(r.values, d.fills?.rule),
          say(r.values, d.fills?.choices),
        )
        const why = unfit(takes, answer)
        if (why) return `${why}.`
      }
    }
    return null
  }
  if (!same(asked.yes, answer)) return null
  for (const { table, d } of tabs) {
    if (table !== got.table.id || !d.asks.some((s) => same(s, asked.step))) continue
    const [one, ...more] = answersOn(world, got, d, false).items.filter(holdsBack)
    if (one)
      return `${one.name}: ${one.wrong ?? 'it needs an answer'}.${more.length ? ` So ${more.length === 1 ? 'does one other' : `do ${more.length} others`}.` : ''}`
  }
  return null
}
