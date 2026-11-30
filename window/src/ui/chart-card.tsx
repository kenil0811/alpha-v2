// A chart in the one card (L31): its name and its own choices in the head, with a Show as
// drop-down drawing the same numbers as stacked columns over time, columns with the running total
// on a second axis, a line each, bars, a donut or a table, with the window's one chart pieces
// (ui/chart.tsx). Each part has one colour, kept across the looks, a key under the drawing saying
// its value, and every value one tip saying where it comes from (ui-rules L19). Settings › Usage's
// spend and a table's Chart view draw with it. Numbers that go by time and by more than one part
// may also show as 3D columns (ui/chart-3d.tsx), last in Show as under its own heading and never a
// card's first look (L55). The look picked is the caller's to keep (the person's, per chart).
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
import { Columns3D } from './chart-3d.tsx'
import { Select } from './field.tsx'
import { FRAME } from './frame.tsx'

export type Look = 'columns' | 'running' | 'lines' | 'bars' | 'donut' | 'table' | '3d'
const LOOK_WORDS: Record<Look, string> = {
  columns: 'Stacked columns',
  running: 'Columns and running total',
  lines: 'Lines',
  bars: 'Bars',
  donut: 'Donut',
  table: 'Table',
  '3d': '3D columns',
}
// the looks that need values over time
const OVER_TIME = new Set<Look>(['columns', 'running', 'lines', '3d'])

// The looks a card offers: those its numbers have, 3D last and only where there are parts to stand
// behind one another (L55).
export function lookOffer(looks: readonly Look[], columns: Column[] | undefined): Look[] {
  const flat = looks.filter((l) => l !== '3d' && (!OVER_TIME.has(l) || columns))
  const parts = columns?.[0]?.values.length ?? 0
  return [...flat, ...(columns && parts > 1 && flat.length ? (['3d'] as const) : [])]
}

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
  look: kept,
  onLook,
  onColumn,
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
  look?: Look | undefined // the look the person picked for this chart, kept by the caller
  onLook?: ((look: Look) => void) | undefined
  onColumn?: ((column: number, part: number) => void) | undefined // a column's click
}) {
  const offered = lookOffer(looks, columns)
  const [own, setOwn] = useState<Look | null>(null)
  const look = own ?? kept ?? offered[0] ?? 'table'
  const shown = offered.includes(look) ? look : (offered[0] ?? 'table')
  const pick = (l: Look) => {
    setOwn(l)
    onLook?.(l)
  }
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
                onChange={(e) => pick(e.target.value as Look)}
                className="h-6.5 w-auto shrink-0 text-sm"
              >
                {offered
                  .filter((l) => l !== '3d')
                  .map((l) => (
                    <option key={l} value={l}>
                      {LOOK_WORDS[l]}
                    </option>
                  ))}
                {offered.includes('3d') && (
                  <optgroup label="3D">
                    <option value="3d">{LOOK_WORDS['3d']}</option>
                  </optgroup>
                )}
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
            {shown === 'columns' && columns && (
              <Columns
                columns={columns}
                source={source}
                onPick={onColumn}
                pickTip={pickTip}
                names={parts.map((p) => p.label)}
              />
            )}
            {shown === '3d' && columns && (
              <Columns3D
                columns={columns}
                parts={parts}
                fmt={fmt}
                source={source}
                onPick={onColumn}
                pickTip={pickTip}
              />
            )}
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
