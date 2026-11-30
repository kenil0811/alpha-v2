// The chart: a bar for each of the view's groups (a choice in its order), or for each month of its
// date, as long as the rows it holds or the sum of a number, in the one chart card (ui/chart-card):
// Show as draws the same numbers as a donut or a table, and by month as columns, the running total
// or a line too (G5). A bar's click shows those rows in the table; every value's tip says where it
// comes from and how it was worked out (G6). With a group and a date both, the months are split by
// the group: stacked columns, the running total, lines, and 3D columns (L55); a column's part shows
// its rows, a rule for each side. The look picked is the person's, kept per table.
import type { FieldView, RowView } from '@alpha/core/api'
import type { Column } from '../../ui/chart.tsx'
import { ChartCard, type Look } from '../../ui/chart-card.tsx'
import { useTableName } from '../context.ts'
import { groupRows, numberOf } from '../engine.ts'
import { money } from '../values.ts'

export function ChartView({
  rows,
  group,
  by,
  measure,
  names,
  onBar,
  onRules,
  look,
  onLook,
}: {
  rows: RowView[]
  group: FieldView | undefined
  by: FieldView | undefined
  measure: FieldView | undefined
  names: Record<string, string>
  onBar: (field: FieldView, key: string) => void
  onRules: (rules: { field: FieldView; key: string }[]) => void // a column's part: both its sides
  look?: Look | undefined
  onLook?: ((look: Look) => void) | undefined
}) {
  const table = useTableName()
  const axis = group ?? by
  // a group and a date: the months, each split by the group
  const months =
    group && by?.kind === 'date' ? groupRows(rows, by, names).filter((m) => m.key) : null
  // a view writes no words over its rows (T5): with nothing to go by, an empty chart
  if (!axis) return <div className="min-h-0 flex-1" />
  const groups = groupRows(rows, axis, names)
  // a choice shows every choice, even with no rows, so the funnel keeps its shape
  const all =
    axis.kind === 'choice'
      ? [
          ...axis.choices.map(
            (c) => groups.find((g) => g.key === c) ?? { key: c, label: c, rows: [] },
          ),
          ...groups.filter((g) => !axis.choices.includes(g.key)),
        ]
      : groups
  const amountOf = (rs: RowView[]) =>
    measure
      ? rs.reduce((n, r) => n + (numberOf(measure, r.values[measure.slug]) ?? 0), 0)
      : rs.length
  const currency =
    measure?.kind === 'money'
      ? ((rows.find((r) => r.values[measure.slug])?.values[measure.slug] as { currency?: string })
          ?.currency ?? 'USD')
      : null
  const words = (n: number) =>
    currency ? money(n, currency, true) : Number.isInteger(n) ? n.toLocaleString() : n.toFixed(1)
  const values = all.map((g) => amountOf(g.rows))
  const sum = values.reduce((a, b) => a + b, 0)
  const parts = all.map((g, i) => ({ label: g.label, value: values[i] ?? 0 }))
  const overTime = axis.kind === 'date'
  const partOf = new Map(all.flatMap((g, i) => g.rows.map((r) => [r, i] as const)))
  const split: Column[] | null = months
    ? months.map((m) => {
        const values = all.map((_, i) => amountOf(m.rows.filter((r) => partOf.get(r) === i)))
        return {
          at: m.label,
          tip: `${m.label}: ${words(values.reduce((a, v) => a + v, 0))}`,
          values,
        }
      })
    : null
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="max-w-stream">
        <ChartCard
          title={
            (measure ? `${measure.name} by ${axis.name}` : `Rows by ${axis.name}`) +
            (split && by ? ` and ${by.name}` : '')
          }
          sub={measure ? `${words(sum)} in all` : `${sum} row${sum === 1 ? '' : 's'}`}
          parts={parts}
          fmt={words}
          source={{
            from: table ? `the ${table} table` : 'this table',
            how: measure ? `The sum of ${measure.name} over its rows` : 'A count of its rows',
            at: new Date(),
          }}
          onPick={(i) => onBar(axis, all[i]?.key ?? '')}
          pickTip="Show these rows in the table"
          // a choice's bars wear its choices' colours; months and others the accent
          colours={axis.kind === 'choice' ? 'parts' : 'accent'}
          looks={
            split
              ? ['bars', 'columns', 'running', 'lines', 'donut', 'table']
              : overTime
                ? ['bars', 'columns', 'running', 'lines', 'table']
                : ['bars', 'donut', 'table']
          }
          look={look}
          onLook={onLook}
          {...(split &&
            months &&
            by &&
            group && {
              columns: split,
              onColumn: (c: number, p: number) =>
                onRules([
                  { field: group, key: all[p]?.key ?? '' },
                  { field: by, key: months[c]?.key ?? '' },
                ]),
            })}
          {...(!split &&
            overTime && {
              columns: parts.map((p) => ({
                at: p.label,
                tip: `${p.label}: ${words(p.value)}`,
                values: [p.value],
              })),
            })}
          table={{
            head: [axis.name, measure ? measure.name : 'Rows'],
            rows: parts.map((p) => ({ key: p.label, cells: [p.label, words(p.value)] })),
          }}
        />
      </div>
    </div>
  )
}
