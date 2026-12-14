// What a person is looking for among a table's rows (the kit format's ranks; rules W23; ui-rules T36): the
// lines with how many rows meet and miss each, the rows that fit best with their marks, a change tried
// before it is saved, the list saved whole, and why a row was wrong for them made into a line.
import { z } from 'zod'
import { config } from '../../config.ts'
import { fitsOf, linesOf, type RowFit, rankedBy } from '../../modules/runs/fit.ts'
import {
  type DraftLine,
  lineFrom,
  saveLines,
  type Tried,
  tryLines,
} from '../../modules/runs/fit-try.ts'
import { Refused } from '../../world/kinds.ts'
import type { RecordOut } from '../../world/records/types.ts'
import type { Table } from '../../world/shape/index.ts'
import { textSpecOf } from '../../world/text.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { FitLines, FitMark, FitRowView, FitView, FitWhy } from '../fit-types.ts'

const marks = (fit: RowFit, keys: string[]): FitMark[] =>
  keys.map((k) => {
    const l = fit.lines.find((x) => x.key === k)
    return { verdict: l?.verdict ?? 'unknown', why: l?.why ?? null }
  })

// The marks of a table's rows, where its module says what fits: the lines once, each row's beside it.
export function fitIn(
  world: World,
  t: Table,
): { fit?: FitLines; marksOf: (row: string) => { fit?: FitMark[] } } {
  const by = rankedBy(world, t)
  const got = by ? fitsOf(world, by.t) : null
  if (!by || !got) return { marksOf: () => ({}) }
  const lines = linesOf(world, by.t)
  // what it must meet first, then what counts in its order
  const inOrder = [
    ...lines.filter((l) => l.under === by.ranks.drops),
    ...lines.filter((l) => l.under !== by.ranks.drops),
  ]
  if (!inOrder.length) return { marksOf: () => ({}) }
  return {
    fit: {
      by: { id: by.t.id, name: by.t.name },
      lines: inOrder.map((l) => ({ words: l.words, must: l.under === by.ranks.drops })),
    },
    marksOf: (row) => {
      const fit = got.fits.get(row)
      return fit?.seen
        ? {
            fit: marks(
              fit,
              inOrder.map((l) => l.key),
            ),
          }
        : {}
    },
  }
}

const Draft = z.object({
  lines: z
    .array(
      z.object({
        key: z.string().nullable(),
        under: z.string().min(1),
        words: z.string().trim().min(1).max(300),
      }),
    )
    .max(30),
})

export function registerFit(ctx: Ctx): void {
  const { app, world, engine, asPerson, live } = ctx
  const ask = () => engine.hands?.runner?.linesAsk ?? null
  const reads = () => engine.hands?.runner?.ask ?? null

  const tableOf = (req: { params: unknown }) => {
    const t = world.shape.table(z.object({ table: z.string() }).parse(req.params).table)
    const spec = t ? textSpecOf(t) : null
    if (!t || !spec?.ranks) throw new Refused('That table does not say what fits.', 'gone')
    return { t, spec, ranks: spec.ranks }
  }

  const viewOf = (t: Table, tried: Tried | null, draft: DraftLine[] | null): FitView => {
    const spec = textSpecOf(t)
    const ranks = spec?.ranks
    const got = fitsOf(world, t)
    if (!ranks || !got) throw new Refused(`${t.name} does not say what fits.`)
    const { measured } = got
    const before = tried?.before ?? got.fits
    const after = tried?.after ?? got.fits
    const lines = tried?.lines ?? linesOf(world, t)
    const records = new Map(world.records.list(measured.id).map((r) => [r.id, r]))
    const order = (fits: Map<string, RowFit>, id: string) => fits.get(id)?.order ?? -1
    const ids =
      tried?.rows ??
      [...records.keys()]
        .filter((id) => got.fits.get(id)?.order != null)
        .sort((a, b) => order(got.fits, b) - order(got.fits, a))
        .slice(0, config.limits().fit_try_rows)
    const field = (name: string) =>
      measured.fields.find((f) => (f.key ?? f.name) === name || f.name === name)
    const decided = (r: RecordOut): string | null => {
      for (const [name, any] of Object.entries(ranks.open)) {
        const f = field(name)
        const v = f ? String(r.values[f.slug] ?? '') : ''
        if (!any.includes(v)) return v || null
      }
      return null
    }
    // where each stood among them, and where it would
    const was = [...ids].sort((a, b) => order(before, b) - order(before, a))
    const placeIn = (fits: Map<string, RowFit>, id: string) =>
      ids.filter((x) => order(fits, x) > order(fits, id)).length
    const moved = (id: string): FitRowView['was'] => {
      if (!tried) return null
      if (after.get(id)?.missed) return before.get(id)?.missed ? null : 'out'
      const by = placeIn(before, id) - placeIn(after, id)
      return by > 0 ? 'up' : by < 0 ? 'down' : null
    }
    const rows = (tried ? ids : was).map((id): FitRowView => {
      const r = records.get(id) as RecordOut
      const fit = after.get(id) as RowFit
      return {
        id,
        name: world.rowName(measured, r.values) || 'A row',
        decided: decided(r),
        match: fit.match,
        was: moved(id),
        marks: marks(
          fit,
          lines.map((l) => l.key),
        ),
      }
    })
    const open = [...records.values()].filter((r) => !decided(r)).map((r) => r.id)
    const back = [...records.keys()].filter(
      (id) => before.get(id)?.missed && after.get(id)?.seen && !after.get(id)?.missed,
    )
    const own = new Map(world.text.list(t.id).map((l) => [l.key, l]))
    return {
      id: t.id,
      name: t.name,
      about: t.about ?? null,
      measured: { id: measured.id, name: measured.name },
      drops: ranks.drops,
      prefers: ranks.prefers,
      matches: field(ranks.match)?.choices ?? [],
      lines: lines.map((l, i) => {
        const on = [...after.values()].flatMap(
          (f) => f.lines.find((x) => x.key === l.key)?.verdict ?? [],
        )
        const key = draft ? (draft[i]?.key ?? null) : l.key
        return {
          key,
          under: l.under === ranks.drops ? ranks.drops : ranks.prefers,
          words: l.words,
          meets: on.filter((v) => v === 'yes').length,
          misses: on.filter((v) => v === 'no').length,
          offered: key ? (own.get(key)?.offered ?? null) : null,
        }
      }),
      rows,
      change: tried
        ? {
            out: open.filter((id) => after.get(id)?.missed && !before.get(id)?.missed).length,
            back: back.length,
            moved: rows.filter((r) => r.was === 'up' || r.was === 'down').length,
            tried: ids.length,
          }
        : null,
    }
  }

  app.get('/api/fit/:table', async (req): Promise<FitView> => viewOf(tableOf(req).t, null, null))

  app.post('/api/fit/:table/try', async (req): Promise<FitView> => {
    const { t } = tableOf(req)
    const { lines } = Draft.parse(req.body)
    const r = engine.hands?.runner
    const tried = await tryLines(world, t, lines, r ? { read: reads(), judge: ask() } : null)
    return viewOf(t, tried, lines)
  })

  app.post('/api/fit/:table/save', async (req): Promise<FitView> => {
    const { t } = tableOf(req)
    const { lines } = Draft.parse(req.body)
    await saveLines(world, t, lines, reads(), asPerson)
    live()
    return viewOf(t, null, null)
  })

  // why a row was wrong for them, made into a line: shown with what it would change, never saved here
  app.post('/api/fit/:table/why', async (req): Promise<FitWhy> => {
    const { t } = tableOf(req)
    const { row, why } = z
      .object({ row: z.string(), why: z.string().trim().min(1).max(500) })
      .parse(req.body)
    const model = reads()
    if (!model) throw new Refused('Alpha can’t reach Claude now, so write the line yourself.')
    return { table: t.id, line: await lineFrom(world, t, row, why, model) }
  })
}
