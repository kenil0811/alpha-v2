// Runs one kit or skill script inside its sandbox. The script imports nothing of
// Alpha's: it is handed `alpha`, whose every call goes to the core over this process's pipes, so
// the network, the world and the gates stay with the core. The script's own output goes to
// stderr; stdout carries only the calls and the result.
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { shape } from '@alpha/kit-sdk'

const [script] = process.argv.slice(2)
const out = (m: unknown) => process.stdout.write(`${JSON.stringify(m)}\n`)
console.log = (...a: unknown[]) => process.stderr.write(`${a.map(String).join(' ')}\n`)

// Its first line is what it is handed (and the rows of a list, when it works one); every other
// line answers one of its calls.
type Start = { input?: unknown; each?: unknown[] }
let started: (s: Start) => void = () => undefined
const start = new Promise<Start>((resolve) => {
  started = resolve
})
let seq = 0
const waiting = new Map<number, (m: { result?: unknown; error?: string; kind?: string }) => void>()
createInterface({ input: process.stdin }).on('line', (line) => {
  const m = JSON.parse(line) as {
    id: number
    result?: unknown
    error?: string
    kind?: string
    start?: Start
  }
  if (m.start) return started(m.start)
  waiting.get(m.id)?.(m)
  waiting.delete(m.id)
})
const given = await start

function call(method: string, params: unknown): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const id = ++seq
    waiting.set(id, (m) =>
      m.error
        ? reject(Object.assign(new Error(m.error), m.kind ? { kind: m.kind } : {}))
        : resolve(m.result),
    )
    out({ id, method, params })
  })
}

// `alpha` is built from the kit API's own shape (kit-sdk): each call sits at its dotted place,
// and a script's positional arguments become the call's input by the names the schema gives;
// an argument left out is left out of the input. alpha.input is what the run was given.
const alpha: Record<string, unknown> = { input: given.input ?? {} }
for (const c of shape()) {
  const path = c.name.split('.')
  let at = alpha
  for (const p of path.slice(0, -1)) {
    at[p] ??= {}
    at = at[p] as Record<string, unknown>
  }
  at[path.at(-1) as string] = (...args: unknown[]) =>
    call(
      c.name,
      c.params === 'object'
        ? args[0]
        : Object.fromEntries(
            c.params.map((k, i) => [k, args[i]]).filter(([, v]) => v !== undefined),
          ),
    )
}

// A tab's maker (kit API 6) shapes what it hands back with these; nothing in them goes to the core.
alpha.tab = {
  made: (values: Record<string, unknown>) => ({ tab: 'made', values }),
  cannot: (words: string, step?: string) => ({ tab: 'cannot', words, ...(step ? { step } : {}) }),
}
alpha.source = {
  // a row's field, as rows.one or rows.list gave the row: its value, and where it came from
  row: (row: { id: string; table?: string; values: Record<string, unknown> }, field: string) => ({
    value: row.values[field] ?? null,
    source: { table: row.table ?? '', row: row.id, field },
  }),
  // a field over many rows, worked out by Alpha from those rows when the tab is kept, so the figure
  // always matches them; here too, so the maker can use it
  sum: (rows: Row[], field: string) => over(rows, field, 'sum'),
  average: (rows: Row[], field: string) => over(rows, field, 'average'),
  count: (rows: Row[], field: string) => over(rows, field, 'count'),
  min: (rows: Row[], field: string) => over(rows, field, 'min'),
  max: (rows: Row[], field: string) => over(rows, field, 'max'),
  // a value read from a connection or the web, and where: said in its side panel
  fetched: (value: unknown, from: string, url?: string) => ({
    value,
    source: { fetched: from, at: new Date().toISOString(), ...(url ? { url } : {}) },
  }),
}

type Row = { id: string; table?: string; values: Record<string, unknown> }
function over(rows: Row[], field: string, how: string) {
  const values = rows.map((r) => r.values[field]).filter((v) => v != null && v !== '')
  const n = values
    .map((v) => (typeof v === 'number' ? v : Number((v as { amount?: unknown })?.amount)))
    .filter((x) => !Number.isNaN(x))
  const total = n.reduce((a, b) => a + b, 0)
  const value =
    how === 'count'
      ? values.length
      : !n.length
        ? null
        : how === 'sum'
          ? total
          : how === 'average'
            ? total / n.length
            : how === 'min'
              ? Math.min(...n)
              : Math.max(...n)
  const money = values.find((v) => v && typeof v === 'object' && 'currency' in v) as
    | { currency: string }
    | undefined
  return {
    value:
      money && typeof value === 'number' && how !== 'count'
        ? { amount: value, currency: money.currency }
        : value,
    source: { rows: rows.map((r) => ({ table: r.table ?? '', row: r.id })), field, how },
  }
}

const why = (err: unknown) => (err instanceof Error ? err.message : String(err))
try {
  const mod = (await import(pathToFileURL(script as string).href)) as {
    default: (a: unknown) => unknown
  }
  if (given.each) {
    // a list worked row by row in this one process: each row answered on its own line, a row that
    // throws kept with why while the rest go on
    const base = (given.input ?? {}) as Record<string, unknown>
    for (const [i, row] of given.each.entries()) {
      alpha.input = { ...base, row }
      try {
        out({ row: i, result: (await mod.default(alpha)) ?? null })
      } catch (err) {
        out({ row: i, error: why(err) })
      }
    }
    out({ done: true, result: { rows: given.each.length } })
  } else out({ done: true, result: (await mod.default(alpha)) ?? null })
} catch (err) {
  out({ done: true, error: why(err) })
}
process.exit(0)
