// A chart in the one card (L31): its name and its own choices in the head, with a Show as
// drop-down drawing the same numbers as stacked columns over time, columns with the running total
// on a second axis, a line each, bars, a donut or a table, with the window's one chart pieces
// (ui/chart.tsx). Each part has one colour, kept across the looks, a key under the drawing saying
// its value, and every value one tip saying where it comes from (ui-rules L19). Settings › Usage's
// spend and a table's Chart view draw with it.
import { type ReactNode, useState } from 'react'
import { CardHead } from './card.tsx'
import {
  Bars,
  ChartTable,
  type Column,
  Columns,
  Donut,
  Key,
  Lines,
  type Part,
  type Source,
} from './chart.tsx'
import { Select } from './field.tsx'
import { FRAME } from './frame.tsx'

export type Look = 'columns' | 'running' | 'lines' | 'bars' | 'donut' | 'table'
const LOOK_WORDS: Record<Look, string> = {
  columns: 'Stacked columns',
  running: 'Columns and running total',
  lines: 'Lines',
  bars: 'Bars',
  donut: 'Donut',
  table: 'Table',
}
// the looks that need values over time
const OVER_TIME = new Set<Look>(['columns', 'running', 'lines'])

export function ChartCard({
  title,
  sub,
  parts,
  fmt,
  columns,
  table,
  controls,
  source,
  onPick,
  pickTip,
  colours,
  looks = ['columns', 'running', 'lines', 'bars', 'donut', 'table'],
}: {
  title: string
  sub?: string | undefined // under its name: "12 rows", "$1,250 in all"
  parts: Part[] // in colour order
  fmt: (n: number) => string
  columns?: Column[] | undefined // one per step in time, by part
  table: { head: string[]; rows: { key: string; cells: ReactNode[] }[] }
  controls?: ReactNode // the card's own choices, before the look
  source?: Source | undefined // where its values come from, in every value's tip (G6)
  onPick?: ((i: number) => void) | undefined // a bar's click (a table's: show these rows)
  pickTip?: string | undefined
  colours?: 'parts' | 'accent' | undefined
  looks?: readonly Look[]
}) {
  const offered = looks.filter((l) => !OVER_TIME.has(l) || columns)
  const [look, setLook] = useState<Look>(offered[0] ?? 'table')
  const shown = offered.includes(look) ? look : (offered[0] ?? 'table')
  return (
    <section aria-label={title} className={FRAME}>
      <CardHead
        label={title}
        sub={sub}
        marks={
          <>
            {controls}
            {offered.length > 1 && (
              <Select
                aria-label="Show as"
                value={shown}
                onChange={(e) => setLook(e.target.value as Look)}
                className="h-6.5 w-auto shrink-0 text-sm"
              >
                {offered.map((l) => (
                  <option key={l} value={l}>
                    {LOOK_WORDS[l]}
                  </option>
                ))}
              </Select>
            )}
          </>
        }
      />
      <div className="flex flex-col gap-3 p-4">
        {shown === 'table' ? (
          <ChartTable {...table} />
        ) : (
          <>
            {shown === 'columns' && columns && <Columns columns={columns} source={source} />}
            {shown === 'running' && columns && (
              <Columns columns={columns} source={source} running={{ fmt }} />
            )}
            {shown === 'lines' && columns && <Lines columns={columns} source={source} />}
            {shown === 'bars' && (
              <Bars
                parts={parts}
                fmt={fmt}
                source={source}
                onPick={onPick}
                pickTip={pickTip}
                colours={colours}
              />
            )}
            {shown === 'donut' && <Donut parts={parts} fmt={fmt} source={source} />}
            {shown !== 'bars' && parts.length > 1 && <Key parts={parts} fmt={fmt} />}
          </>
        )}
      </div>
    </section>
  )
}
