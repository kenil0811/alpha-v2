// A made tab on a row (tabs on every row, step 2): its maker's kept result, drawn by its page. Its
// own line is the page's head line (one line, no band): each chooser (a month) and when it was made
// at the left; Regenerate beside Download PDF at the right (L51). A first make says so with the
// working light in the page's place (L43); Regenerate keeps the kept one on screen, its wheel
// turning, and swaps once. A make that failed keeps the last result, with Failed, when and why, and
// Retry (T5); a tab that cannot be made for this row says why in one line (call 11). Each person's
// last pick of a chooser is kept for them, per table.
import type { ModuleView, PageSummary, RowTab, TabView } from '@alpha/core/api'
import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { NO_RECORD, useLayout } from './layout.ts'
import { PageView } from './PageView.tsx'
import { dateWords } from './time.ts'
import { useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button } from './ui/button.tsx'
import { Failed } from './ui/failed.tsx'
import { Select } from './ui/field.tsx'

export function MadeTab({
  row,
  table,
  tab,
  m,
  page,
  version,
}: {
  row: string
  table: string // whose picks the person keeps: the row's table
  tab: RowTab & { id: string }
  m: ModuleView
  page: PageSummary
  version: number
}) {
  const { layout, change } = useLayout()
  const kept = layout.records[table] ?? NO_RECORD
  const picks = kept.picks?.[tab.id] ?? {}
  const [view, setView] = useState<TabView | null>(null)
  const { busy, act } = useAct()
  const q = encodeURIComponent(JSON.stringify(picks))
  const load = useCallback(
    () =>
      api
        .get<TabView>(`/api/rows/${row}/tabs/${tab.id}?choice=${q}`)
        .then(setView, () => undefined),
    [row, tab.id, q],
  )
  useEffect(() => {
    if (version >= 0) void load()
  }, [load, version])
  // while it is being made, ask again until it is done
  useEffect(() => {
    if (view?.state !== 'making') return
    const t = setTimeout(() => void load(), 1500)
    return () => clearTimeout(t)
  }, [view, load])
  const pick = (key: string, value: string) =>
    change({
      records: {
        [table]: { ...kept, picks: { ...kept.picks, [tab.id]: { ...picks, [key]: value } } },
      },
    })
  const regenerate = () =>
    act(async () => {
      setView(
        await api.post<TabView>(`/api/rows/${row}/tabs/${tab.id}/make`, {
          choice: view?.choice ?? picks,
        }),
      )
    })
  const made = view?.made
  const making = view?.state === 'making'
  const head = (
    <>
      {view?.choosers.map((c) => (
        <span key={c.key} className="flex items-center gap-1.5 text-ink-3 text-md">
          {c.label}
          <Select
            value={c.picked}
            aria-label={c.label}
            onChange={(e) => pick(c.key, e.target.value)}
            className="h-7 w-auto text-ink"
          >
            {c.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        </span>
      ))}
      {made && (
        <span className="shrink-0 text-ink-3 text-sm">
          As of {dateWords(made.madeAt, 'day-clock')}
          {made.madeBy.startsWith('automation:')
            ? `, by ${made.madeBy.slice('automation:'.length)}`
            : ''}
        </span>
      )}
    </>
  )
  const acts = (
    <Button size="sm" busy={busy || making} onClick={regenerate}>
      {!(busy || making) && <RefreshCw className="size-3.5" />}
      Regenerate
    </Button>
  )
  const under =
    view?.state === 'failed' ? (
      <Failed
        words={`Could not make this${view.at ? ` at ${dateWords(view.at, 'clock')}` : ''}: ${view.words ?? 'no reason given.'}`}
        onRetry={regenerate}
      />
    ) : view?.state === 'cannot' ? (
      <p className="text-ink-2 text-md">{view.words}</p>
    ) : null
  if (made)
    return (
      <PageView
        m={m}
        page={page}
        version={version + Date.parse(made.madeAt)}
        record={row}
        choice={view?.choice}
        head={head}
        acts={acts}
        under={under}
      />
    )
  // nothing made yet for this choice: the same head line, and the page's place says why
  return (
    <div>
      <div className="flex max-w-page flex-wrap items-center gap-x-3 gap-y-2 px-7 pt-4">
        {head}
        <span className="flex-1" />
        {view && view.state !== 'cannot' && acts}
      </div>
      <div className="max-w-page px-7 pt-4">
        {under ??
          (view?.state !== 'none' || !view ? (
            <Busy className="text-ink-3 text-md">Making this tab</Busy>
          ) : null)}
      </div>
    </div>
  )
}
