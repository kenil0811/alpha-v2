// A row's one-press moves, as its module says them (the kit format's A row's move): the ones a table
// offers, and one pressed. The values are the person's own, in one line of the journal; what stood
// there before is given back with it, for Undo; a workflow that starts on the state a move leaves starts as on any change.
import { z } from 'zod'
import { Refused } from '../../world/kinds.ts'
import { resetWords } from '../../world/records/index.ts'
import type { Field, Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import type { Ctx } from '../ctx.ts'
import type { MovedView, RowMoveView } from '../row-types.ts'

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
const fieldOf = (t: Table, name: string): Field | undefined =>
  t.fields.find((f) => same(f.key ?? f.name, name) || same(f.name, name))

// The moves a table's rows take, each field by its slug, as the window matches them to a row. One
// whose field or choice is gone is not offered.
export function movesOf(world: World, t: Table): { moves?: RowMoveView[] } {
  const moves = (t.written?.moves ?? []).flatMap((m): RowMoveView[] => {
    const sets = Object.entries(m.sets).map(([k, v]) => {
      const f = fieldOf(t, k)
      return f?.choices.some((c) => same(c, v)) ? f : null
    })
    const when = Object.entries(m.when ?? {}).map(([k, v]) => [fieldOf(t, k)?.slug, v] as const)
    if (sets.some((f) => !f) || when.some(([slug]) => !slug)) return []
    const lines = m.why && world.shape.ownTable(t.module.id, m.why.lines)
    return [
      {
        name: m.name,
        when: Object.fromEntries(when as [string, string[]][]),
        ...(m.why && lines ? { why: { table: lines.id, reasons: m.why.reasons } } : {}),
      },
    ]
  })
  return moves.length ? { moves } : {}
}

// A field only its workflows and its rows' moves set (the kit format's auto): no hand writes it, by
// any door.
export function byItself(t: Table, fields: Field[]): void {
  for (const f of fields)
    if (isAuto(t, f)) {
      const moves = (t.written?.moves ?? []).map((m) => m.name)
      throw new Refused(
        `${f.name} follows the work on the row and is not set by hand${moves.length ? `: ${moves.join(', ')} on the row change it` : ''}.`,
      )
    }
}
export const isAuto = (t: Table, f: Field): boolean =>
  !!t.written?.auto?.some((a) => same(a, f.key ?? f.name))

// A value typed over taken back to the one beside it, as it came: read from its page or connection
// (rules D3, D6), or worked out by its script.
export function resetField(world: World, user: string, t: Table, row: string, f: Field): void {
  const r = world.records.get(row)?.record
  const beside = r?.provenance[f.slug]?.beside
  if (!r || !beside) throw new Refused(`${f.name} has nothing beside it to go back to.`)
  const provenance =
    beside.kind === 'looked_up'
      ? { kind: 'looked_up' as const, source: beside.source ?? {} }
      : {
          kind: 'computed' as const,
          source: {
            formula: beside.formula ?? 'Alpha’s figure',
            ...(beside.note ? { note: beside.note } : {}),
          },
        }
  world.records.change(t.id, [{ id: row, values: { [f.name]: beside.value }, provenance }], {
    actor: { kind: 'person', id: user },
    user,
    byHand: { words: `Reset ${f.name} to ${resetWords(beside)} on ${world.rowName(t, r.values)}` },
  })
}

// Whether a row is one a move is offered on.
const offered = (m: RowMoveView, values: Record<string, unknown>): boolean =>
  Object.entries(m.when).every(([slug, any]) =>
    [values[slug] ?? ''].flat().some((v) => any.some((x) => same(x, String(v)))),
  )

// A move pressed: its values set as the person's own. Gives what puts each field back: their own value
// before it, or Reset, where a script's or a page's stood there.
export function moveRow(world: World, user: string, row: string, name: string): MovedView {
  const got = world.records.get(row)
  if (!got) throw new Refused('That row is not there.', 'gone')
  const t = got.table
  const spec = t.written?.moves?.find((m) => same(m.name, name))
  const view = movesOf(world, t).moves?.find((m) => same(m.name, name))
  if (!spec || !view) throw new Refused(`${t.name}'s rows have no ${name}.`)
  const title = world.rowName(t, got.record.values) || 'A row'
  if (!offered(view, got.record.values))
    throw new Refused(`${title} has moved on: ${name} is not for it now.`)
  const values = Object.fromEntries(
    Object.entries(spec.sets).map(([k, v]) => {
      const f = fieldOf(t, k) as Field
      return [f.name, f.choices.find((c) => same(c, v)) ?? v]
    }),
  )
  const back = Object.keys(values).map((field) => {
    const slug = (fieldOf(t, field) as Field).slug
    const was = got.record.values[slug] ?? null
    const theirs = got.record.provenance[slug]?.kind === 'stated'
    return was !== null && !theirs ? { field } : { field, value: was }
  })
  world.records.change(t.id, [{ id: row, values, provenance: { kind: 'stated' } }], {
    actor: { kind: 'person', id: user },
    user,
    byHand: { words: `${spec.name}: ${title}` },
  })
  return { name: spec.name, back }
}

// A move taken back (Undo): each field it set as it was, while the row still holds what it left.
export function moveBack(world: World, user: string, row: string, did: MovedView): void {
  const got = world.records.get(row)
  if (!got) throw new Refused('That row is not there.', 'gone')
  const t = got.table
  const spec = t.written?.moves?.find((m) => same(m.name, did.name))
  for (const b of did.back) {
    const f = fieldOf(t, b.field)
    const left = Object.entries(spec?.sets ?? {}).find(
      ([k]) => f && fieldOf(t, k)?.id === f.id,
    )?.[1]
    if (!f || !left || !same(String(got.record.values[f.slug] ?? ''), left))
      throw new Refused('The row has moved on since, so there is nothing to undo.')
    if (!('value' in b)) resetField(world, user, t, row, f)
    else
      world.records.change(
        t.id,
        [{ id: row, values: { [f.name]: b.value }, provenance: { kind: 'stated' } }],
        {
          actor: { kind: 'person', id: user },
          user,
          byHand: { words: `Undid ${did.name}: ${world.rowName(t, got.record.values) || 'a row'}` },
        },
      )
  }
}

export function registerMoves(ctx: Ctx): void {
  const { app, world, user, live } = ctx
  app.post('/api/rows/:row/move', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const { name } = z.object({ name: z.string() }).parse(req.body)
    const out = moveRow(world, user.id, row, name)
    live()
    return out
  })
  app.post('/api/rows/:row/move/back', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const did = z
      .object({
        name: z.string(),
        back: z.array(z.object({ field: z.string(), value: z.unknown().optional() })),
      })
      .parse(req.body)
    moveBack(world, user.id, row, did)
    live()
    return { ok: true }
  })
}
