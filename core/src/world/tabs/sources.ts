// Where each value a tab shows came from (tabs on every row, step 3, Kenil's look of 30 Nov): one
// row's field; many rows, summed, averaged, counted or their least or most, worked out by Alpha so
// the figure always matches its rows; words the model wrote from figures (or a person edited); or
// read from a connection. A click on a value opens its side panel, which says which, with each row
// it came from opening where it can be changed.
import type { World } from '../world.ts'

export interface RowRef {
  table: string // the table as the kit names it: its key, or its name
  row: string
}
export type Source =
  | { table: string; row: string; field: string } // one row's field
  | { rows: RowRef[]; field: string; how: How } // many rows' field, worked out by Alpha
  | { written: true; by?: string; from?: { table: string; row: string; field: string }[] }
  | { fetched: string; at?: string; url?: string } // read from a connection (QuickBooks)

export type How = 'sum' | 'average' | 'count' | 'min' | 'max'
export const HOWS: How[] = ['sum', 'average', 'count', 'min', 'max']

// a kit names a table by its key or its name, which two modules may share (Clients in two kits): a
// source's own row says which it is, wherever that row is still there; a field by key or name
const tableNamed = (world: World, name: string, row?: string) =>
  (row ? world.records.tableOf(row) : undefined) ??
  world.shape.tables().find((t) => t.key === name) ??
  world.shape.table(name)
const fieldNamed = (t: NonNullable<ReturnType<typeof tableNamed>>, name: string) =>
  t.fields.find((f) => f.key === name || f.name === name || f.slug === name)

// One row's value of a field, as stored
function storedOf(world: World, ref: RowRef, field: string): unknown {
  const t = tableNamed(world, ref.table, ref.row)
  const f = t && fieldNamed(t, field)
  const got = world.records.get(ref.row)
  return f && got ? (got.record.values[f.slug] ?? null) : null
}

const amountOf = (v: unknown): number | null =>
  typeof v === 'number'
    ? v
    : v && typeof v === 'object' && 'amount' in v
      ? Number((v as { amount: unknown }).amount)
      : null

// A field worked out over rows, by Alpha from the rows as they are now: money stays money, in the
// first row's currency; rows with no value are left out, and count counts those with one.
export function workedOut(world: World, s: { rows: RowRef[]; field: string; how: How }): unknown {
  const values = s.rows.map((r) => storedOf(world, r, s.field)).filter((v) => v != null && v !== '')
  if (s.how === 'count') return values.length
  const numbers = values.map(amountOf).filter((n): n is number => n !== null && !Number.isNaN(n))
  if (!numbers.length) return null
  const n =
    s.how === 'sum'
      ? numbers.reduce((a, b) => a + b, 0)
      : s.how === 'average'
        ? numbers.reduce((a, b) => a + b, 0) / numbers.length
        : s.how === 'min'
          ? Math.min(...numbers)
          : Math.max(...numbers)
  const money = values.find((v) => v && typeof v === 'object' && 'currency' in v) as
    | { currency: string }
    | undefined
  const rounded = Math.round(n * 100) / 100
  return money ? { amount: rounded, currency: money.currency } : rounded
}

const isRows = (s: unknown): s is { rows: RowRef[]; field: string; how: How } =>
  !!s &&
  typeof s === 'object' &&
  Array.isArray((s as { rows?: unknown }).rows) &&
  HOWS.includes((s as { how?: How }).how as How)

// What a maker handed back, with every value worked out over rows done again by Alpha, so no kit
// can hand back a sum its rows do not add up to.
export function settled<V extends { value: unknown; source?: unknown }>(
  world: World,
  values: Record<string, V>,
): Record<string, V> {
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [
      k,
      isRows(v.source) ? { ...v, value: workedOut(world, v.source) } : v,
    ]),
  )
}

// What a value's side panel shows: where it came from, in words and rows, read from the world now
export type ValueSource =
  | { kind: 'row'; row: Named }
  | { kind: 'rows'; how: How; field: string; table: string; tableId: string | null; rows: Named[] }
  | { kind: 'written'; by: string | null; from: Named[] }
  | { kind: 'fetched'; from: string; at: string | null; url: string | null }
  | { kind: 'made' } // a value the maker worked out itself, from nothing it named

export interface Named {
  id: string // the row
  name: string
  table: string
  tableId: string | null
  field: string
  value: unknown // as it is now
}

function named(world: World, ref: RowRef, field: string): Named {
  const t = tableNamed(world, ref.table, ref.row)
  const got = world.records.get(ref.row)
  return {
    id: ref.row,
    name: got ? world.rowName(got.table, got.record.values) || 'A row' : 'A row since deleted',
    table: t?.name ?? ref.table,
    tableId: t?.id ?? null,
    field: (t && fieldNamed(t, field)?.name) ?? field,
    value: storedOf(world, ref, field),
  }
}

export function explain(
  world: World,
  source: unknown,
  byWords: (by: string) => string,
): ValueSource {
  const s = source as Record<string, unknown> | undefined
  if (s && typeof s.row === 'string' && typeof s.field === 'string')
    return { kind: 'row', row: named(world, s as unknown as RowRef, s.field) }
  if (isRows(s)) {
    const t = tableNamed(world, s.rows[0]?.table ?? '', s.rows[0]?.row)
    return {
      kind: 'rows',
      how: s.how,
      field: (t && fieldNamed(t, s.field)?.name) ?? s.field,
      table: t?.name ?? s.rows[0]?.table ?? '',
      tableId: t?.id ?? null,
      rows: s.rows.map((r) => named(world, r, s.field)),
    }
  }
  if (s && s.written === true) {
    const from = Array.isArray(s.from)
      ? (s.from as { table: string; row: string; field: string }[])
      : []
    return {
      kind: 'written',
      by: typeof s.by === 'string' ? byWords(s.by) : null,
      from: from.map((f) => named(world, f, f.field)),
    }
  }
  if (s && typeof s.fetched === 'string')
    return {
      kind: 'fetched',
      from: s.fetched,
      at: typeof s.at === 'string' ? s.at : null,
      url: typeof s.url === 'string' && /^https:\/\//.test(s.url) ? s.url : null,
    }
  return { kind: 'made' }
}

// The rows a value was written from: every value with one row's source found in what the model was
// given, so its panel can list them
export function rowsIn(from: unknown, found: { table: string; row: string; field: string }[] = []) {
  if (Array.isArray(from)) for (const x of from) rowsIn(x, found)
  else if (from && typeof from === 'object') {
    const s = (from as { source?: Record<string, unknown> }).source
    if ('value' in from && s && typeof s.row === 'string' && typeof s.field === 'string')
      found.push({ table: String(s.table ?? ''), row: s.row, field: s.field })
    else for (const x of Object.values(from)) rowsIn(x, found)
  }
  return found
}

// What the model is given to write from: each value plain, never its source
export const plainOf = (from: unknown): unknown =>
  Array.isArray(from)
    ? from.map(plainOf)
    : from && typeof from === 'object'
      ? 'value' in from && 'source' in from
        ? (from as { value: unknown }).value
        : Object.fromEntries(Object.entries(from).map(([k, v]) => [k, plainOf(v)]))
      : from
