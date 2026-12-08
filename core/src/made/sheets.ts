// Rows as a source hands them, as plain sheets a person opens (Export, files step 3). An object
// inside a row becomes columns named by its path (BillAddr.City); a list of objects inside a row
// (an invoice's lines) goes on a sheet of its own, each item carrying the Id of the row it came
// from, so nothing is cut and every cell holds one plain value. A list of plain values is one cell,
// its values joined.
import type { SheetOut } from '@alpha/connector-files'

type Value = string | number | boolean | null

interface Flat {
  values: Map<string, Value>
  lists: Map<string, unknown[]>
}

function flatten(v: unknown, path: string, out: Flat): void {
  if (v === null || v === undefined) return
  if (Array.isArray(v)) {
    if (v.some((x) => x !== null && typeof x === 'object')) {
      out.lists.set(path, [...(out.lists.get(path) ?? []), ...v])
      return
    }
    const words = v.filter((x) => x !== null && x !== undefined).map(String)
    if (words.length) out.values.set(path, words.join(', '))
    return
  }
  if (typeof v === 'object') {
    for (const [k, x] of Object.entries(v as Record<string, unknown>))
      flatten(x, path ? `${path}.${k}` : k, out)
    return
  }
  out.values.set(path || 'Value', typeof v === 'bigint' ? String(v) : (v as Value))
}

// The row's own Id, when it has one, for the rows of its lists to name it by; else its place.
const idOf = (row: unknown, place: number): Value => {
  if (row && typeof row === 'object' && !Array.isArray(row)) {
    const r = row as Record<string, unknown>
    for (const k of ['Id', 'id', 'ID'])
      if (typeof r[k] === 'string' || typeof r[k] === 'number') return r[k] as Value
  }
  return place
}

// A list's rows as sheets: its own first, then each list inside its rows, by the list's name.
export function tabulate(name: string, rows: unknown[]): SheetOut[] {
  const header: string[] = []
  const seen = new Set<string>()
  const flat = rows.map((r) => {
    const f: Flat = { values: new Map(), lists: new Map() }
    flatten(r, '', f)
    for (const k of f.values.keys())
      if (!seen.has(k)) {
        seen.add(k)
        header.push(k)
      }
    return f
  })
  const own: SheetOut = {
    name,
    header,
    rows: flat.map((f) => header.map((h) => f.values.get(h) ?? null)),
  }
  // each list inside the rows, its items named by the row they came from
  const children = new Map<string, unknown[]>()
  flat.forEach((f, i) => {
    for (const [key, items] of f.lists) {
      const from = idOf(rows[i], i + 1)
      const tagged = items.map((x) =>
        x && typeof x === 'object' && !Array.isArray(x)
          ? { [`${name} Id`]: from, ...(x as Record<string, unknown>) }
          : { [`${name} Id`]: from, Value: x },
      )
      children.set(key, [...(children.get(key) ?? []), ...tagged])
    }
  })
  return [own, ...[...children].flatMap(([key, items]) => tabulate(`${name} · ${key}`, items))]
}

// The rows a sheet holds, under its header.
export const rowsOf = (sheets: SheetOut[]): number => sheets.reduce((n, s) => n + s.rows.length, 0)
