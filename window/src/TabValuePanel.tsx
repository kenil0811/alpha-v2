// Where one value of a made tab came from, beside the page (tabs on every row, Kenil's look of 30
// Nov): one row's field; many rows worked out by Alpha (a sum, an average, a count, the lowest or
// highest), each row listed with its value; words written from figures, or edited by a person; or
// read from a connection. Each row opens in its table, where it is changed, and Open these rows
// opens them all.
import type { Named, Sourced, ValueSource } from '@alpha/core/api'
import { ExternalLink, PanelRightOpen } from 'lucide-react'
import { openLink } from './opened.ts'
import { money } from './table/values.ts'
import { dateWords } from './time.ts'
import { Button } from './ui/button.tsx'
import { Failed, useLoad } from './ui/failed.tsx'
import { SidePanel } from './ui/side-panel.tsx'

const HOW: Record<string, string> = {
  sum: 'Sum',
  average: 'Average',
  count: 'Count',
  min: 'Lowest',
  max: 'Highest',
}

export const valueWords = (v: unknown): string =>
  v == null || v === ''
    ? 'None'
    : typeof v === 'object' && v && 'amount' in v
      ? money(
          Number((v as { amount: unknown }).amount),
          String((v as { currency?: unknown }).currency ?? 'USD'),
        )
      : typeof v === 'number'
        ? v.toLocaleString('en-US', { maximumFractionDigits: 2 })
        : String(v)

const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/[_-]/g, ' ')

const open = (r: Named) =>
  openLink(
    r.tableId
      ? `#/table/${r.tableId}/${r.id}?field=${encodeURIComponent(r.field)}`
      : `#/row/${r.id}`,
  )

function Rows({ rows }: { rows: Named[] }) {
  return (
    <ol className="flex flex-col">
      {rows.map((r) => (
        <li key={`${r.id}:${r.field}`}>
          <button
            type="button"
            onClick={() => open(r)}
            className="flex w-full items-baseline gap-3 border-hair border-t py-2 text-left text-md hover:bg-hover"
          >
            <span className="min-w-0 flex-1 truncate text-ink">{r.name}</span>
            <span className="text-ink-3 text-sm">{r.field}</span>
            <span className="text-ink tabular-nums">{valueWords(r.value)}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

export function TabValuePanel({
  url,
  version,
  onClose,
}: {
  url: string // the value's own address in the core, with its choice and version
  version: number
  onClose: () => void
}) {
  const { data, failed, retry } = useLoad<{
    key: string
    value: Sourced
    source: ValueSource
    edited: { by: string; was: unknown } | null
  }>(url, version)
  const s = data?.source
  return (
    <SidePanel title={data ? label(data.key) : 'Where it came from'} onClose={onClose}>
      <div className="flex flex-col gap-4 p-4">
        {failed && <Failed words={failed} onRetry={retry} />}
        {data && (
          // a figure large; words at reading size
          <div
            className={
              typeof data.value.value === 'string' && data.value.value.length > 24
                ? 'text-ink text-md'
                : 'font-medium text-2xl text-ink tabular-nums'
            }
          >
            {valueWords(data.value.value)}
          </div>
        )}
        {data?.edited && (
          <p className="text-ink-2 text-md">
            Edited by {data.edited.by} in this version; it was {valueWords(data.edited.was)}.
          </p>
        )}
        {s?.kind === 'row' && (
          <>
            <p className="text-ink-2 text-md">
              From {s.row.field} of {s.row.name} in {s.row.table}.
            </p>
            <Rows rows={[s.row]} />
          </>
        )}
        {s?.kind === 'rows' && (
          <>
            <p className="text-ink-2 text-md">
              {HOW[s.how] ?? s.how} of {s.field}, {s.rows.length} row
              {s.rows.length === 1 ? '' : 's'} in {s.table}, worked out by Alpha
            </p>
            <Rows rows={s.rows} />
            {s.tableId && (
              <div>
                <Button
                  size="sm"
                  onClick={() =>
                    openLink(`#/table/${s.tableId}?only=${s.rows.map((r) => r.id).join(',')}`)
                  }
                >
                  <PanelRightOpen className="size-3.5" />
                  Open these rows in {s.table}
                </Button>
              </div>
            )}
          </>
        )}
        {s?.kind === 'written' && (
          <>
            <p className="text-ink-2 text-md">
              {s.by
                ? `Edited by ${s.by}${s.from.length ? ', from words Alpha wrote from these figures' : ''}.`
                : s.from.length
                  ? 'Written by Alpha from these figures, and nothing else.'
                  : 'Written by Alpha when this was made.'}
            </p>
            {s.from.length > 0 && <Rows rows={s.from} />}
          </>
        )}
        {s?.kind === 'fetched' && (
          <>
            <p className="text-ink-2 text-md">
              From {s.from}
              {s.at ? `, read ${dateWords(s.at, 'day-clock')}` : ''}.
            </p>
            {s.url && (
              <div>
                <Button size="sm" onClick={() => window.open(s.url ?? '', '_blank', 'noreferrer')}>
                  <ExternalLink className="size-3.5" />
                  Open in {s.from}
                </Button>
              </div>
            )}
          </>
        )}
        {s?.kind === 'made' && <p className="text-ink-2 text-md">Worked out by the tab itself.</p>}
      </div>
    </SidePanel>
  )
}
