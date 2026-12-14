// A change of what a person is looking for, tried before it is saved (rules W23): the lines as they
// would be, held to the rows that fit best now, each row said as it would come out beside where it
// stands. What Alpha judges for a line still being tried is kept under a key of its own, taken by the
// line if it is saved, so nothing is judged twice and nothing saved changes until then.
import { config } from '../../config.ts'
import type { Ask } from '../../files/reading.ts'
import { all, run } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import type { Table, WriteCtx } from '../../world/shape/index.ts'
import { type Reading, readLine, textSpecOf } from '../../world/text.ts'
import type { World } from '../../world/world.ts'
import { sha } from '../kits/read.ts'
import { type FitLine, fitOf, judgedOf, keepFits, linesOf, type RowFit } from './fit.ts'
import { asJudged, judgeBatch, type Pending } from './judge-lines.ts'

// A line of the list as the person has it on screen: one that is there by its key, or a new one.
export interface DraftLine {
  key: string | null
  under: string
  words: string
}
export interface Tried {
  measured: Table
  lines: (FitLine & { saved: boolean })[] // in the order given, each with the key its fits go by
  before: Map<string, RowFit>
  after: Map<string, RowFit>
  rows: string[] // the rows it was tried on, the best fitting first as it would be
}

const TRY = 'try:'
// what a line's words read as, so trying, trying again and saving read them once
const readings = new Map<string, Reading>()

const specOf = (t: Table) => {
  const spec = textSpecOf(t)
  if (!spec?.ranks) throw new Refused(`${t.name} does not say what fits.`)
  return spec
}

// A line's reading: a check code holds only where the field it reads is a number, a date or a choice;
// anything said in words is judged, as a word that is there says little of what is meant.
async function readingOf(world: World, t: Table, l: DraftLine, ask: Ask | null): Promise<Reading> {
  const spec = specOf(t)
  const key = `${t.id} ${l.words}`
  const known = readings.get(key)
  if (known) return known
  const judged: Reading = {
    field: spec.measures as string,
    test: spec.judge ?? '',
    value: l.words,
  }
  const measured = world.shape.ownTable(t.module.id, spec.measures as string)
  const checks = measured?.fields.filter(
    (f) => ['number', 'money', 'date', 'choice'].includes(f.kind) && !f.many,
  )
  // how well it fits is Alpha's own word, never a check
  const own = [spec.ranks?.match, spec.ranks?.order]
  const some = checks?.some((f) => !own.includes(f.key ?? f.name))
  const out = some ? await readLine(world, t, l.under, l.words, ask, l.key).catch(() => null) : null
  const held = out?.reading && checks?.find((f) => f.name === out.reading.field)
  const reading = held && !own.includes(held.key ?? held.name) ? (out?.reading as Reading) : judged
  readings.set(key, reading)
  return reading
}

async function draftOf(world: World, t: Table, draft: DraftLine[], ask: Ask | null) {
  const spec = specOf(t)
  const now = new Map(linesOf(world, t).map((l) => [l.key, l]))
  return Promise.all(
    draft.map(async (d): Promise<FitLine & { saved: boolean }> => {
      const words = d.words.replace(/\s+/g, ' ').trim()
      if (!words) throw new Refused('A line says something.')
      if (!(d.under in spec.headings))
        throw new Refused(`${t.name}'s headings are ${Object.keys(spec.headings).join(', ')}.`)
      const was = d.key ? now.get(d.key) : undefined
      if (was && was.words === words)
        return { ...was, under: d.under, saved: was.under === d.under }
      return {
        key: `${TRY}${sha(words).slice(0, 16)}`,
        under: d.under,
        words,
        reading: await readingOf(world, t, { ...d, words }, ask),
        saved: false,
      }
    }),
  )
}

export async function tryLines(
  world: World,
  t: Table,
  draft: DraftLine[],
  asks: { read: Ask | null; judge: Ask | null } | null, // how its words are read, and who judges them
): Promise<Tried> {
  const spec = specOf(t)
  const measured = world.shape.ownTable(t.module.id, spec.measures as string)
  if (!measured) throw new Refused(`${t.name} measures ${spec.measures}, which is not there.`)
  const all_ = world.records.list(measured.id)
  const held = (lines: FitLine[]) => {
    const judged = judgedOf(world, lines)
    return new Map(all_.map((r) => [r.id, fitOf(r, measured, spec, lines, judged)]))
  }
  const before = held(linesOf(world, t))
  const lines = await draftOf(world, t, draft, asks?.read ?? null)
  // tried on the rows that fit best now: what the person looks down
  const best = all_
    .filter((r) => before.get(r.id)?.order != null)
    .sort((a, b) => (before.get(b.id)?.order ?? 0) - (before.get(a.id)?.order ?? 0))
    .slice(0, config.limits().fit_try_rows)
  const judged = lines.filter((l) => l.reading?.test === spec.judge)
  const known = judgedOf(world, judged)
  const pending = best.flatMap((row): Pending[] => {
    const todo = judged.filter((l) => !known.has(`${l.key} ${row.id}`))
    return todo.length ? [{ row, lines: todo, ...asJudged(world, measured, row) }] : []
  })
  const judge = asks?.judge
  if (pending.length && judge) {
    const few = config.limits().fit_try_rows_a_call
    await Promise.all(
      Array.from({ length: Math.ceil(pending.length / few) }, (_, i) =>
        judgeBatch(world, measured, pending.slice(i * few, (i + 1) * few), judge),
      ),
    )
  }
  const after = held(lines)
  const order = (id: string) => after.get(id)?.order ?? -1
  return {
    measured,
    lines,
    before,
    after,
    rows: best.map((r) => r.id).sort((a, b) => order(b) - order(a)),
  }
}

// The list saved as the person has it: lines gone, changed, new and moved, in one go; what was judged
// while it was tried is theirs, and every row is said as it fits now.
export async function saveLines(
  world: World,
  t: Table,
  draft: DraftLine[],
  ask: Ask | null,
  ctx: WriteCtx,
): Promise<void> {
  const lines = await draftOf(world, t, draft, ask)
  const now = new Map(world.text.list(t.id).map((l) => [l.key, l]))
  const kept = new Set(draft.flatMap((d) => (d.key ? [d.key] : [])))
  for (const key of now.keys()) if (!kept.has(key)) world.text.remove(world, key, ctx)
  const keys = lines.map((l, i) => {
    const key = draft[i]?.key ?? null
    if (l.saved && key) return key
    const saved = world.text.save(
      world,
      t,
      { key, under: l.under, words: l.words },
      { reading: l.reading as Reading },
      ctx,
    )
    if (l.key.startsWith(TRY))
      run(
        world.db,
        'UPDATE OR REPLACE text_judgements SET line_key = ? WHERE line_key = ?',
        saved.key,
        l.key,
      )
    return saved.key
  })
  world.text.order(t.id, keys, ctx)
  forget(world)
  keepFits(world, t, { ...ctx, actor: { kind: 'system', id: 'fit' } })
}

// What was judged for lines that were tried and never saved.
export function forget(world: World): void {
  if (all(world.db, `SELECT 1 FROM text_judgements WHERE line_key LIKE '${TRY}%' LIMIT 1`).length)
    run(world.db, `DELETE FROM text_judgements WHERE line_key LIKE '${TRY}%'`)
}

const WHY_SCHEMA = {
  type: 'object',
  properties: {
    words: { type: 'string' },
    under: { type: 'string' },
    change: { type: 'string' },
  },
  required: ['words', 'under'],
} as const

// Why a row was wrong for them, as a line that would have kept it from being picked: a new one, or one
// there already said more exactly. Never saved by itself.
export async function lineFrom(
  world: World,
  t: Table,
  row: string,
  why: string,
  ask: Ask,
): Promise<DraftLine> {
  const spec = specOf(t)
  const got = world.records.get(row)
  if (!got) throw new Refused('That row is not there.', 'gone')
  const lines = linesOf(world, t)
  const heads = [spec.ranks?.drops ?? '', spec.ranks?.prefers ?? '']
  const a = (
    await ask(
      config.fittingWhy({
        module: t.module.name,
        table: got.table.name,
        row: asJudged(world, got.table, got.record).text,
        why,
        heads: heads.join(', then '),
        lines:
          lines.map((l, i) => `- L${i + 1}, under ${l.under}: ${l.words}`).join('\n') || '(none)',
      }),
      WHY_SCHEMA as never,
    )
  ).answer as { words?: string; under?: string; change?: string }
  const words = String(a?.words ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  const at = /^L(\d+)$/.exec(String(a?.change ?? '').trim())?.[1]
  return {
    key: at ? (lines[Number(at) - 1]?.key ?? null) : null,
    under: heads.includes(a?.under ?? '') ? (a.under as string) : (heads[1] as string),
    words: (words || why).slice(0, 200),
  }
}
