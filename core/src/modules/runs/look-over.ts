// What a run read from a site or a connection, looked over before anything is done with it
// (docs/rules.md, D23); a document's cells and lines are read as they are. Two looks: code leaves out
// a value that is only a site's own words (config/words.yaml, page_words) as it lands; then the
// model, once a step that read them has ended, is shown the rows it added or
// changed and names the values that are not what their field holds. Each is marked on its row with
// why, and the row is held back: no workflow changes its state, and none that starts on a state is
// handed it, until the person says the value is right or it changes. A value is looked at once.
import { config } from '../../config.ts'
import type { Ask } from '../../files/reading.ts'
import { all, one } from '../../world/db.ts'
import { doubt, doubtedBefore, doubtsOn, endDoubt } from '../../world/doubts.ts'
import type { Landed, LandInput, RecordOut } from '../../world/records/index.ts'
import { type Field, findField, type Table, type WriteCtx } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'

const SCHEMA = {
  type: 'object',
  properties: {
    wrong: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          row: { type: 'string' },
          field: { type: 'string' },
          why: { type: 'string' },
        },
        required: ['row', 'field', 'why'],
      },
    },
  },
  required: ['wrong'],
} as const

// A value that is only a site's own words, in any letters.
export function pageWords(v: unknown): boolean {
  if (typeof v !== 'string' || !v.trim()) return false
  const s = v.trim().replace(/\s+/g, ' ')
  return config.words().page_words.some((p) => new RegExp(`^(?:${p})$`, 'i').test(s))
}

interface Item {
  key: string
  row?: string
  values: Record<string, unknown>
  url?: string
}

// The items of a landing without the values that are only a site's own words, and what was left
// out, to be marked once their rows are there (markLeftOut).
export function withoutPageWords<T extends Item & { places?: unknown }>(
  items: T[],
): { items: T[]; left: LeftOut[] } {
  const left: LeftOut[] = []
  const out = items.map((i) => {
    if (i.places) return i // a document's cells and lines are read as they are
    const bad = Object.entries(i.values ?? {}).filter(([, v]) => pageWords(v))
    if (!bad.length) return i
    for (const [field, v] of bad)
      left.push({ key: i.key, row: i.row ?? null, field, gave: String(v) })
    const names = new Set(bad.map(([k]) => k))
    return {
      ...i,
      values: Object.fromEntries(Object.entries(i.values).filter(([k]) => !names.has(k))),
    }
  })
  return { items: out, left }
}
interface LeftOut {
  key: string
  row: string | null
  field: string
  gave: string
}

// Each left-out value marked on its row, where the row holds nothing in its place.
export function markLeftOut(
  world: World,
  table: Table,
  fieldOf: (name: string) => Field,
  left: LeftOut[],
  run: string,
): void {
  for (const l of left) {
    const id = l.row ?? world.records.byKey(table.id, l.key)
    const got = id ? world.records.get(id) : undefined
    const f = fieldOf(l.field)
    if (!got || (got.record.values[f.slug] ?? null) !== null) continue
    doubt(world.db, {
      row: got.record.id,
      field: f.id,
      value: null,
      why: `Its page gave “${clip(l.gave, 80)}” here, the site's own words, so it was left out.`,
      run,
    })
  }
}

// A script's values for a row in doubt, without a change of its state: the row stays where it is.
export function heldBack(
  world: World,
  table: Table,
  row: RecordOut,
  values: Record<string, unknown>,
  fieldOf: (name: string) => Field,
): { values: Record<string, unknown>; held: boolean } {
  const doubts = doubtsOn(world.db, table, [row]).get(row.id)
  if (!doubts) return { values, held: false }
  const inDoubt = new Set(doubts.map((d) => d.field.id))
  const moves = Object.entries(values).filter(([k, v]) => {
    const f = fieldOf(k)
    if (f.kind !== 'choice' || inDoubt.has(f.id) || same(row.values[f.slug], v)) return false
    // a row with no state yet takes its first: it moves on from there only once it is settled
    const first = (f.default ?? f.choices[0] ?? '').toLowerCase()
    return (row.values[f.slug] ?? null) !== null || String(v).toLowerCase() !== first
  })
  if (!moves.length) return { values, held: false }
  const out = new Set(moves.map(([k]) => k))
  return {
    values: Object.fromEntries(Object.entries(values).filter(([k]) => !out.has(k))),
    held: true,
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// A script's values for a row, its state left as it is while the row is in doubt.
export function stays(
  world: World,
  run: string,
  t: Table,
  id: string,
  values: Record<string, unknown>,
): Record<string, unknown> {
  const got = world.records.get(id)
  if (!got || got.table.id !== t.id) return values
  const out = heldBack(world, t, got.record, values, (n) => findField(t, n, true))
  if (out.held) noteHeld(run, id)
  return out.values
}

// A script's landing: a value that is only a site's own words left out and marked on its row, and
// a row in doubt kept in its state; a row left with nothing to write is not written.
export function landRead(
  world: World,
  run: string,
  t: Table,
  items: LandInput[],
  account: string,
  label: string,
  ctx: WriteCtx,
): Landed {
  const clean = withoutPageWords(items)
  for (const i of items) readAgain(world, t, i, clean.left)
  const landed = world.records.land(
    t.id,
    clean.items.flatMap((i) => {
      const id = i.row ?? world.records.byKey(t.id, i.key)
      if (!id) return [i]
      const values = stays(world, run, t, id, i.values)
      return Object.keys(values).length ? [{ ...i, values }] : []
    }),
    { connector: `automation:${label}`, account },
    ctx,
  )
  markLeftOut(world, t, (n) => findField(t, n, true), clean.left, run)
  return landed
}

// A row read again: where the read gives a field that was left out of it before, or gives it as empty,
// what it left out then is no longer said of the row, unless this read gave the site's words again.
function readAgain(world: World, t: Table, i: Item, left: LeftOut[]): void {
  const id = i.row ?? world.records.byKey(t.id, i.key)
  const got = id ? world.records.get(id) : undefined
  if (!id || got?.table.id !== t.id) return
  const out = (doubtsOn(world.db, t, [got.record]).get(id) ?? []).filter(
    (d) => (got.record.values[d.field.slug] ?? null) === null,
  )
  const given = new Set(Object.keys(i.values ?? {}).map((k) => findField(t, k, true).id))
  if (!out.some((d) => given.has(d.field.id))) return
  const again = new Set(
    left.filter((l) => l.key === i.key).map((l) => findField(t, l.field, true).id),
  )
  for (const d of out) if (!again.has(d.field.id)) endDoubt(world.db, id, d.field.id)
}

// The rows of one step's run still in doubt that it would have moved on, kept on the run.
const held = new Map<string, Set<string>>()
export function noteHeld(run: string, row: string): void {
  held.set(run, (held.get(run) ?? new Set()).add(row))
}

const LOOKED: ReadonlySet<string> = new Set(['text', 'number', 'money', 'date', 'url', 'email'])

// One step's run looked over. What it adds to the step's words: what looks wrong, and which rows it
// held back; nothing when all is as it should be.
export async function lookOver(
  world: World,
  ask: Ask | null,
  at: {
    run: string
    automation: string
    module: string | null
    rows: string[]
    added: Set<string>
  },
): Promise<string> {
  const actor = { kind: 'automation' as const, id: at.automation }
  const byTable = new Map<string, { table: Table; rows: RecordOut[] }>()
  for (const id of at.rows) {
    const got = world.records.get(id)
    if (!got) continue
    const t = byTable.get(got.table.id) ?? { table: got.table, rows: [] }
    t.rows.push(got.record)
    byTable.set(got.table.id, t)
  }
  if (ask)
    for (const { table, rows } of byTable.values())
      await lookAt(world, ask, table, rows, at).catch((err) =>
        world.line({
          actor,
          kind: 'judging_failed',
          words: `Alpha could not look over what came into ${table.name}: ${err instanceof Error ? err.message : String(err)}`,
          run: at.run,
          module: at.module,
        }),
      )
  return [...wrongWords(world, at.run), ...heldWords(world, at.run)].join(' ')
}

async function lookAt(
  world: World,
  ask: Ask,
  table: Table,
  rows: RecordOut[],
  at: { run: string; automation: string; module: string | null; added: Set<string> },
): Promise<void> {
  const most = config.limits().look_over_characters
  // what this step's run wrote, never what an earlier step read
  const since =
    one<{ started_at: string }>(world.db, 'SELECT started_at FROM runs WHERE id = ?', at.run)
      ?.started_at ?? ''
  const fields = table.fields.filter((f) => LOOKED.has(f.kind) && !f.kept && !f.sensitive)
  const asked = rows.flatMap((r) => {
    // what a script read, each value looked at once
    const read = fields.filter((f) => {
      const p = r.provenance[f.slug]
      const v = r.values[f.slug]
      // read by a script from a site or a connection, never a document's cell or line
      return (
        p?.kind === 'looked_up' &&
        !!p.source.connector?.startsWith('automation:') &&
        // off a page, or on a row this run brought in: never what a later step works out on it
        (!!p.source.url || at.added.has(r.id)) &&
        !p.source.file &&
        !p.source.document &&
        p.at >= since &&
        v !== undefined &&
        v !== null &&
        v !== '' &&
        !doubtedBefore(world.db, r.id, f.id, v)
      )
    })
    return read.length ? [{ r, read }] : []
  })
  if (!asked.length) return
  const head = [
    `Table: ${table.name}${table.about ? `, ${table.about}` : ''}`,
    `Fields:\n${fields.map((f) => `- ${f.name} (${f.kind})${f.about ? `: ${f.about}` : ''}`).join('\n')}`,
  ].join('\n\n')
  const budget = config.limits().judging_tokens * 4
  let batch: typeof asked = []
  let size = 0
  let wrong = 0
  const send = async () => {
    if (!batch.length) return
    const mine = new Map(batch.map((b, i) => [`R${i + 1}`, b]))
    const out = await ask(
      `${head}\n\nRows:\n${batch.map((b, i) => `- R${i + 1}: ${text(b, most)}`).join('\n')}`,
      SCHEMA as never,
    )
    world.spend.add(
      { kind: 'run', run: at.run, module: at.module, automation: at.automation },
      out.uses ?? [],
    )
    const a = out.answer as { wrong?: { row?: string; field?: string; why?: string }[] } | null
    for (const w of a?.wrong ?? []) {
      const b = mine.get(String(w.row))
      const f = b?.read.find((x) => x.name.toLowerCase() === String(w.field).toLowerCase())
      if (!b || !f) continue // never a value it was not asked about
      const why = String(w.why ?? '').trim()
      doubt(world.db, {
        row: b.r.id,
        field: f.id,
        value: b.r.values[f.slug],
        why: clip(why, 200) || 'It does not look like what this field holds.',
        run: at.run,
      })
      wrong++
    }
    batch = []
    size = 0
  }
  for (const b of asked) {
    const n = text(b, most).length
    if (size + n > budget) await send()
    batch.push(b)
    size += n
  }
  await send()
  world.line({
    actor: { kind: 'automation', id: at.automation },
    kind: 'run_step',
    words: `Looked over ${asked.length} row${asked.length === 1 ? '' : 's'} read into ${table.name}: ${
      wrong ? `${wrong} value${wrong === 1 ? ' looks' : 's look'} wrong` : 'nothing looks wrong'
    }.`,
    data: { table: table.id, rows: asked.length, wrong },
    run: at.run,
    module: at.module,
  })
}

const text = (b: { r: RecordOut; read: Field[] }, most: number): string =>
  b.read
    .map((f) => {
      const v = b.r.values[f.slug]
      return `${f.name}: ${clip(typeof v === 'object' ? JSON.stringify(v) : String(v), most)}`
    })
    .join('; ')

const clip = (s: string, most: number): string => {
  const one = s.trim().replace(/\s+/g, ' ')
  return one.length > most ? `${one.slice(0, most - 1)}…` : one
}

// What of a run's values is in doubt, by row: “Company on Apple”.
function wrongWords(world: World, run: string): string[] {
  const ids = all<{ record_id: string }>(
    world.db,
    'SELECT DISTINCT record_id FROM doubts WHERE run_id = ? AND settled_at IS NULL',
    run,
  )
  const said = ids.flatMap(({ record_id }) => {
    const got = world.records.get(record_id)
    if (!got) return []
    const on = doubtsOn(world.db, got.table, [got.record]).get(record_id) ?? []
    return on.map(
      (d) => `${d.field.name} on ${world.rowName(got.table, got.record.values) || 'a row'}`,
    )
  })
  if (!said.length) return []
  return [
    `${said.length === 1 ? '1 value looks wrong and is' : `${said.length} values look wrong and are`} marked: ${listed(said)}.`,
  ]
}

function heldWords(world: World, run: string): string[] {
  const rows = [...(held.get(run) ?? [])]
  held.delete(run)
  if (!rows.length) return []
  const names = rows.map((id) => {
    const got = world.records.get(id)
    return (got && world.rowName(got.table, got.record.values)) || 'a row'
  })
  return [
    `${rows.length === 1 ? '1 row stays' : `${rows.length} rows stay`} where ${rows.length === 1 ? 'it is' : 'they are'} until you settle the value marked on ${rows.length === 1 ? 'it' : 'each'}: ${listed(names)}.`,
  ]
}

const listed = (s: string[]): string =>
  s.length > 5 ? `${s.slice(0, 5).join(', ')} and ${s.length - 5} more` : s.join(', ')

// Whether a row is in doubt: a workflow that starts on a state is not handed it yet.
export function inDoubt(world: World, id: string): boolean {
  const got = world.records.get(id)
  return !!got && doubtsOn(world.db, got.table, [got.record]).size > 0
}
