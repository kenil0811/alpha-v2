// How rows fit what a person is looking for (the kit format's ranks; rules W23; Kenil, 14 Dec: no
// points). Lines under one heading a row must meet: one it misses, it is out. Lines under the other
// count for it in their order: a row that meets the first comes before one that does not, whatever the
// rest, and one that does not say stands between the two. Read from each line's check or Alpha's verdict
// (judge-lines.ts), never counted by a script, so what a row's page says, what a list sorts by and
// what a workflow picks are one thing.
import type { TextSpec } from '@alpha/kit-sdk'
import { all } from '../../world/db.ts'
import type { RecordOut } from '../../world/records/types.ts'
import type { Table, WriteCtx } from '../../world/shape/index.ts'
import { type Reading, textSpecOf } from '../../world/text.ts'
import type { World } from '../../world/world.ts'
import { sha } from '../kits/read.ts'
import { holds, type Verdict } from './judge-lines.ts'

// A line as a row is held to it: saved, or still being tried.
export interface FitLine {
  key: string
  under: string
  words: string
  reading: Reading | null
}
export interface LineFit {
  key: string
  words: string
  heading: string
  verdict: Verdict
  why: string | null
}
export interface RowFit {
  seen: boolean // whether anything is known of it yet
  match: 0 | 1 | 2 | null // how well, the best 0; none when it is out or not seen
  order: number | null
  missed: LineFit | null
  lines: LineFit[] // what it must meet, then what counts, the most important first
}
type Ranks = NonNullable<TextSpec['ranks']>

// What ranks a table's rows: the table of lines of its module that says so.
export function rankedBy(world: World, measured: Table): { t: Table; ranks: Ranks } | null {
  for (const t of world.shape.tables(measured.module.id)) {
    const spec = textSpecOf(t)
    if (spec?.ranks && world.shape.ownTable(t.module.id, spec.measures ?? '')?.id === measured.id)
      return { t, ranks: spec.ranks }
  }
  return null
}

export const linesOf = (world: World, t: Table): FitLine[] =>
  world.text.list(t.id).map(({ key, under, words, reading }) => ({ key, under, words, reading }))

// What Alpha judged of each row for these lines, by line and row; a verdict on words since changed
// is none.
type Judged = Map<string, { verdict: Verdict; why: string | null }>
export function judgedOf(world: World, lines: FitLine[], row: string | null = null): Judged {
  if (!lines.length) return new Map()
  const hash = new Map(lines.map((l) => [l.key, sha(l.words)]))
  return new Map(
    all<{ line_key: string; record_id: string; verdict: Verdict; why: string | null; h: string }>(
      world.db,
      `SELECT line_key, record_id, verdict, why, line_hash AS h FROM text_judgements
       WHERE line_key IN (${lines.map(() => '?').join(', ')})${row ? ' AND record_id = ?' : ''}`,
      ...lines.map((l) => l.key),
      ...(row ? [row] : []),
    )
      .filter((v) => hash.get(v.line_key) === v.h)
      .map((v) => [`${v.line_key} ${v.record_id}`, { verdict: v.verdict, why: v.why }]),
  )
}

// One row against the lines. The order is each preferred line in turn, met over not said over missed,
// read as one number, so it compares as the lines do.
export function fitOf(
  row: RecordOut,
  measured: Table,
  spec: TextSpec,
  lines: FitLine[],
  judged: Judged,
): RowFit {
  const ranks = spec.ranks as Ranks
  const held = lines.map((l): LineFit & { known: boolean } => {
    const check = !!l.reading && l.reading.test !== spec.judge
    const said = check ? holds(l.reading as Reading, row, measured) : undefined
    const v = check ? undefined : judged.get(`${l.key} ${row.id}`)
    const f = check ? measured.fields.find((x) => x.name === l.reading?.field) : undefined
    const value = f ? row.values[f.slug] : undefined
    return {
      key: l.key,
      words: l.words,
      heading: l.under === ranks.drops ? ranks.drops : ranks.prefers,
      verdict: check
        ? said === null
          ? 'unknown'
          : said
            ? 'yes'
            : 'no'
        : (v?.verdict ?? 'unknown'),
      why: v?.why ?? (f && said !== null ? `${f.name}: ${plain(value)}` : null),
      known: check ? said !== null : !!v,
    }
  })
  const bare = ({ known: _, ...l }: LineFit & { known: boolean }): LineFit => l
  const must = held.filter((l) => l.heading === ranks.drops).map(bare)
  const better = held.filter((l) => l.heading === ranks.prefers).map(bare)
  const seen = held.some((l) => l.known)
  const missed = must.find((l) => l.verdict === 'no') ?? null
  const met = better.filter((l) => l.verdict === 'yes').length
  const most = met * 2 > better.length
  const first = better[0]?.verdict === 'yes'
  const match = !better.length
    ? 1
    : first && most && better.every((l) => l.verdict !== 'no')
      ? 0
      : first || most
        ? 1
        : 2
  return {
    seen,
    missed,
    match: !seen || missed ? null : match,
    order:
      !seen || missed
        ? null
        : better.reduce(
            (n, l) => n * 3 + (l.verdict === 'yes' ? 2 : l.verdict === 'unknown' ? 1 : 0),
            0,
          ),
    lines: [...must, ...better],
  }
}
const plain = (v: unknown): string =>
  v && typeof v === 'object' && 'amount' in v
    ? `${Number((v as { amount: unknown }).amount).toLocaleString('en-US')} ${(v as { currency?: unknown }).currency ?? ''}`.trim()
    : String(v)

// Every row a table of lines ranks, as it stands now.
export function fitsOf(
  world: World,
  t: Table,
): { measured: Table; fits: Map<string, RowFit> } | null {
  const spec = textSpecOf(t)
  const measured = spec?.ranks ? world.shape.ownTable(t.module.id, spec.measures ?? '') : undefined
  if (!spec || !measured) return null
  const lines = linesOf(world, t)
  const judged = judgedOf(world, lines)
  return {
    measured,
    fits: new Map(
      world.records.list(measured.id).map((r) => [r.id, fitOf(r, measured, spec, lines, judged)]),
    ),
  }
}

// How well each row fits, kept on the row in the two fields the kit names, so a list sorts and shows
// it; what the person set there by hand stays theirs.
export function keepFits(world: World, t: Table, ctx: WriteCtx): void {
  const ranks = textSpecOf(t)?.ranks
  const got = ranks ? fitsOf(world, t) : null
  if (!ranks || !got) return
  const field = (name: string) =>
    got.measured.fields.find((f) => (f.key ?? f.name) === name || f.name === name)
  const [match, order] = [field(ranks.match), field(ranks.order)]
  if (!match || !order) return
  const rows = new Map(world.records.list(got.measured.id).map((r) => [r.id, r]))
  const changes = [...got.fits].flatMap(([id, fit]) => {
    const r = rows.get(id)
    if (!r || !fit.seen) return []
    const now = {
      [match.name]: fit.match === null ? null : (match.choices[fit.match] ?? null),
      [order.name]: fit.order,
    }
    const values = Object.fromEntries(
      Object.entries(now).filter(([name, v]) => {
        const f = name === match.name ? match : order
        return (r.values[f.slug] ?? null) !== v && r.provenance[f.slug]?.kind !== 'stated'
      }),
    )
    return Object.keys(values).length
      ? [{ id, values, provenance: { kind: 'computed' as const, source: { formula: t.name } } }]
      : []
  })
  if (changes.length) world.records.change(got.measured.id, changes, ctx)
}

// A row's fit as a script reads it (alpha.rows.fit).
export function fitForScript(world: World, row: string) {
  const got = world.records.get(row)
  const by = got ? rankedBy(world, got.table) : null
  const spec = by ? textSpecOf(by.t) : null
  if (!got || !by || !spec) return null
  const lines = linesOf(world, by.t)
  const fit = fitOf(got.record, got.table, spec, lines, judgedOf(world, lines, row))
  if (!fit.seen) return null
  const match = got.table.fields.find(
    (f) => (f.key ?? f.name) === by.ranks.match || f.name === by.ranks.match,
  )
  return {
    match: fit.match === null ? null : (match?.choices[fit.match] ?? null),
    order: fit.order,
    missed: fit.missed ? { line: fit.missed.words, why: fit.missed.why } : null,
    lines: fit.lines.map((l) => ({
      line: l.words,
      heading: l.heading,
      verdict: l.verdict === 'unknown' ? null : l.verdict,
      why: l.why,
    })),
  }
}
