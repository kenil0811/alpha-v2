// The window's one way of drawing a chart: bars, columns over time (stacked, or with a running
// total on a second axis), lines, a donut, the key under them and the same numbers as a table. A
// table's Chart view and the spend card on Settings › Usage both draw with these, and a module's
// page draws the same looks in its own frame (kit.js), so none drifts apart. Each part has one
// colour, kept across the looks: the page's option colours, which a choice wears by its place too
// (ui-rules T17), which hold in dark mode, and none of which is a status's (G3). Every value has
// one tip: the value, where it comes from, how it was worked out, and as of when (G6).
import type { ReactNode } from 'react'
import { dateWords } from '../time.ts'
import { cn } from './cn.ts'

const FILL = ['opt-1', 'opt-2', 'opt-3', 'opt-4', 'opt-5', 'opt-6', 'opt-7', 'opt-8']
export const fill = (i: number) => `var(--${FILL[i % FILL.length]})`

// Where a chart's values come from and how they were worked out, said in every value's tip.
export interface Source {
  from: string // "Settings › Usage", "the Bids table"
  how: string // "Each reply's and run's cost, at API prices"
  at: Date // as of when
}

// A value's one tip: its words, then where it comes from, how, and as of when.
export const valueTip = (value: string, source?: Source | undefined, more?: string) =>
  [
    value,
    ...(source
      ? [`From ${source.from}`, source.how, `As of ${dateWords(source.at, 'clock')}`]
      : []),
    ...(more ? [more] : []),
  ].join('\n')

export interface Part {
  label: string
  value: number
  note?: string // what else it counts, after the value in its key: "205,100 tokens"
}

// A bar for each part, as long as its value, its words at the right. With onPick each bar is a
// button (a table's: show these rows); one colour for all (the accent) or each its own.
export function Bars({
  parts,
  fmt,
  onPick,
  pickTip,
  colours,
  source,
}: {
  parts: Part[]
  fmt: (n: number) => string
  onPick?: ((i: number) => void) | undefined
  pickTip?: string | undefined
  colours?: 'parts' | 'accent' | undefined
  source?: Source | undefined
}) {
  const top = Math.max(1e-9, ...parts.map((p) => p.value))
  return (
    <div className="flex flex-col gap-1.5">
      {parts.map((p, i) => {
        const inner = (
          <>
            <span className="truncate text-ink-2">{p.label}</span>
            <span className="h-4.5 overflow-hidden rounded-sm bg-sunk">
              <span
                className="block h-full rounded-sm"
                style={{
                  width: `${(p.value / top) * 100}%`,
                  minWidth: p.value ? 2 : 0,
                  background: colours === 'accent' ? 'var(--accent)' : fill(i),
                }}
              />
            </span>
            <span className="text-right text-ink tabular-nums">
              {fmt(p.value)}
              {p.note && <span className="text-ink-3"> · {p.note}</span>}
            </span>
          </>
        )
        const row =
          'grid grid-cols-[minmax(6rem,10rem)_1fr_auto] items-center gap-3 rounded-sm px-1 py-0.5 text-left text-md'
        const tip = valueTip(`${p.label}: ${fmt(p.value)}`, source, onPick ? pickTip : undefined)
        return onPick ? (
          <button
            key={p.label || i}
            type="button"
            onClick={() => onPick(i)}
            data-tip={tip}
            className={cn(row, 'hover:bg-hover')}
          >
            {inner}
          </button>
        ) : (
          <div key={p.label || i} className={row} data-tip={tip}>
            {inner}
          </div>
        )
      })}
    </div>
  )
}

export interface Column {
  at: string
  tip: string // its value in words: "29: $1.23"
  values: number[] // one for each part, in colour order
}

// Columns over time, each part stacked in its colour; with running, the total so far as a line on
// a second axis at the right (G7). With onPick a part of a column is a button: its rows.
export function Columns({
  columns,
  source,
  running,
  onPick,
  pickTip,
  names,
}: {
  columns: Column[]
  source?: Source | undefined
  running?: { fmt: (n: number) => string } | undefined
  names?: string[] | undefined // each part's name, in colour order: what a clickable part says
  onPick?: ((column: number, part: number) => void) | undefined
  pickTip?: string | undefined
}) {
  const top = Math.max(1e-9, ...columns.map((c) => c.values.reduce((a, v) => a + v, 0)))
  // the total so far at each step, for the running line
  const sums: number[] = []
  for (const c of columns) sums.push((sums.at(-1) ?? 0) + c.values.reduce((a, v) => a + v, 0))
  const most = Math.max(1e-9, sums.at(-1) ?? 0)
  // the line runs to the last step with a value, never on into days still to come
  const last = columns.findLastIndex((c) => c.values.some((v) => v > 0))
  return (
    <div>
      {running && (
        <div className="flex justify-between pb-1 text-ink-3 text-sm tabular-nums">
          <span>Each day</span>
          <span>So far · {running.fmt(sums.at(-1) ?? 0)}</span>
        </div>
      )}
      <div className="relative flex h-40 items-end gap-0.5 border-line border-b">
        {running && (
          <svg
            aria-hidden
            viewBox={`0 0 ${columns.length} 100`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
          >
            <polyline
              fill="none"
              stroke="var(--ink-2)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
              points={sums
                .slice(0, last + 1)
                .map((s, i) => `${i + 0.5},${100 - (s / most) * 100}`)
                .join(' ')}
            />
          </svg>
        )}
        {columns.map((c, i) => (
          <div
            key={c.at}
            className="flex h-full min-w-0 flex-1 flex-col-reverse"
            data-tip={valueTip(
              c.tip,
              source,
              running ? `So far: ${running.fmt(sums[i] ?? 0)}` : onPick ? pickTip : undefined,
            )}
          >
            {c.values.map((v, p) =>
              v > 0 ? (
                onPick ? (
                  <button
                    key={p}
                    type="button"
                    aria-label={`${names?.[p] ?? ''}, ${c.at}`}
                    onClick={() => onPick(i, p)}
                    className="block w-full cursor-pointer hover:brightness-110"
                    style={{ height: `${(v / top) * 100}%`, minHeight: 1, background: fill(p) }}
                  />
                ) : (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: a part's place is its identity
                    key={p}
                    className="block w-full"
                    style={{ height: `${(v / top) * 100}%`, minHeight: 1, background: fill(p) }}
                  />
                )
              ) : null,
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-between pt-1 text-ink-3 text-sm tabular-nums">
        <span>{columns[0]?.at}</span>
        <span>{columns.at(-1)?.at}</span>
      </div>
    </div>
  )
}

// A line for each part over time, through its value at each step (G7).
export function Lines({ columns, source }: { columns: Column[]; source?: Source | undefined }) {
  const parts = columns[0]?.values.length ?? 0
  const top = Math.max(1e-9, ...columns.flatMap((c) => c.values))
  const n = Math.max(1, columns.length)
  return (
    <div>
      <div className="relative h-40 border-line border-b">
        <svg
          viewBox={`0 0 ${n} 100`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          role="img"
          aria-label="Line chart"
        >
          {Array.from({ length: parts }, (_, p) => (
            <polyline
              key={p}
              fill="none"
              stroke={fill(p)}
              strokeWidth="1.75"
              vectorEffect="non-scaling-stroke"
              points={columns
                .map((c, i) => `${i + 0.5},${100 - ((c.values[p] ?? 0) / top) * 100}`)
                .join(' ')}
            />
          ))}
        </svg>
        {/* the value under the pointer: one band a step, each with its tip */}
        <div className="absolute inset-0 flex">
          {columns.map((c) => (
            <div key={c.at} className="h-full min-w-0 flex-1" data-tip={valueTip(c.tip, source)} />
          ))}
        </div>
      </div>
      <div className="flex justify-between pt-1 text-ink-3 text-sm tabular-nums">
        <span>{columns[0]?.at}</span>
        <span>{columns.at(-1)?.at}</span>
      </div>
    </div>
  )
}

export function Donut({
  parts,
  fmt,
  source,
}: {
  parts: Part[]
  fmt: (n: number) => string
  source?: Source | undefined
}) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0) || 1
  let at = 0
  // one circle per part, its dash the part's share: no arcs to work out
  return (
    <svg viewBox="0 0 42 42" className="mx-auto size-40" role="img" aria-label="Donut chart">
      {parts.map((p, i) => {
        const share = (Math.max(0, p.value) / total) * 100
        const c = (
          <circle
            key={p.label}
            cx="21"
            cy="21"
            r="15.915"
            fill="none"
            strokeWidth="6"
            stroke={fill(i)}
            strokeDasharray={`${share} ${100 - share}`}
            strokeDashoffset={25 - at}
            data-tip={valueTip(`${p.label}: ${fmt(p.value)}`, source)}
          />
        )
        at += share
        return c
      })}
    </svg>
  )
}

export function Key({ parts, fmt }: { parts: Part[]; fmt: (n: number) => string }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-ink-2 text-md">
      {parts.map((p, i) => (
        <span key={p.label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: fill(i) }} />
          {p.label}
          <span className="text-ink tabular-nums">{fmt(p.value)}</span>
          {p.note && <span className="text-ink-3 tabular-nums">{p.note}</span>}
        </span>
      ))}
    </div>
  )
}

export function ChartTable({
  head,
  rows,
}: {
  head: string[]
  rows: { key: string; cells: ReactNode[] }[]
}) {
  return (
    <table className="w-full border-collapse text-md">
      <thead>
        <tr className="text-left text-ink-3 text-sm">
          {head.map((h, i) => (
            <th
              key={h}
              className={cn('border-line border-b py-1 pr-3 font-normal', i > 0 && 'text-right')}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="tabular-nums">
        {rows.map((r) => (
          <tr key={r.key}>
            {r.cells.map((c, i) => (
              <td
                // biome-ignore lint/suspicious/noArrayIndexKey: a cell's place is its column
                key={i}
                className={cn(
                  'whitespace-nowrap border-hair border-b py-1.5 pr-3',
                  i > 0 ? 'text-right text-ink-2' : 'text-ink',
                )}
              >
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
