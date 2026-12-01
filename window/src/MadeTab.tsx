// A made tab on a row (tabs on every row, steps 2 and 3): its maker's kept result, drawn by its page.
// Its own line is the page's head line, one line (Kenil's look, 30 Nov): each chooser (a month),
// Version (Latest, then each saved one), and as of when or who edited it, with a mark when
// what its maker read is different now (call 27); Regenerate and Download PDF's icon at the right.
// Everything on the page is changed by clicking it: a click on a value opens where it came from
// beside the page (one row, the rows a sum was worked out from, the figures words were written
// from); a double-click on a value edits it in place, kept as the person's draft, and the line says
// "Edited, not saved" with Save version (named in the line; on a saved version, Save, which saves it
// again under its own name) and Discard. Anything on it is edited the same way, figures too, kept in
// that version alone: the rows it came from never change (Kenil, 30 Nov). A right-click on a saved
// version's line in Version deletes it, asked in a dialog. A first make says so
// with the working light (L43); Regenerate keeps the kept one on screen and swaps once; a make that
// failed keeps the last, with Failed and Retry (T5); one that cannot be made says why (call 11).
import type { ModuleView, PageSummary, RowTab, TabView } from '@alpha/core/api'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { NO_RECORD, useLayout } from './layout.ts'
import { PageView } from './PageView.tsx'
import { typedMoney } from './table/values.ts'
import { dateWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button } from './ui/button.tsx'
import { Confirm } from './ui/dialog.tsx'
import { Failed } from './ui/failed.tsx'
import { Field, Select } from './ui/field.tsx'
import { notify } from './ui/notice.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { SaveCancel } from './ui/yes-no.tsx'

export function MadeTab({
  row,
  table,
  tab,
  m,
  page,
  version,
  narrow = false,
  onShown,
}: {
  row: string
  table: string // whose picks the person keeps: the row's table
  tab: RowTab & { id: string }
  m: ModuleView
  page: PageSummary
  version: number
  narrow?: boolean // in the table's side panel: Regenerate as its icon too
  // what the tab shows now (its choice, the saved version), for Ask about this on the row's page
  onShown?:
    | ((shown: { choice: Record<string, string>; version: string | null }) => void)
    | undefined
}) {
  const { layout, change } = useLayout()
  const kept = layout.records[table] ?? NO_RECORD
  const picks = kept.picks?.[tab.id] ?? {}
  const [view, setView] = useState<TabView | null>(null)
  const [saved, setSaved] = useState<string | null>(null) // a saved version shown
  const [naming, setNaming] = useState<string | null>(null) // Save version's name, being typed
  const [drawn, setDrawn] = useState(0) // the person's own edits: the page asks again
  const remake = useRef(false) // a button ran an automation on the row: made again once it changes
  // a saved version to delete, from a right-click on its line in Version; asked in a dialog (R3)
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null)
  const { busy, act, problem } = useAct()
  const base = `/api/rows/${row}/tabs/${tab.id}`
  const q = `choice=${encodeURIComponent(JSON.stringify(view?.choice ?? picks))}${saved ? `&version=${saved}` : ''}`
  const load = useCallback(
    () =>
      api
        .get<TabView>(
          `${base}?choice=${encodeURIComponent(JSON.stringify(picks))}${saved ? `&version=${saved}` : ''}`,
        )
        .then(
          (v) => {
            setView(v)
            // a version that is not this tab's any more (deleted elsewhere) shows Latest
            if (saved && v.showing !== saved) setSaved(null)
            // a button's automation, or Alpha asked from the page, changed what the tab read: made
            // again from it, once. Asked from a saved version, that version stays as it was and
            // the new Latest shows, said in a notice (Kenil, 1 Dec)
            if (remake.current && v.changed && v.state === 'made') {
              remake.current = false
              const from = v.showing ? v.versions.find((x) => x.id === v.showing) : undefined
              if (from) setSaved(null)
              void api.post<TabView>(`${base}/make`, { choice: v.choice }).then((made) => {
                setView(made)
                if (from)
                  notify({
                    words: `Made again as Latest. Your saved version ${from.name} is as it was.`,
                  })
              })
            }
          },
          () => undefined,
        ),
    // biome-ignore lint/correctness/useExhaustiveDependencies: picks is read through its words
    [base, JSON.stringify(picks), saved],
  )
  useEffect(() => {
    if (version >= 0) void load()
  }, [load, version])
  const shownKey = `${JSON.stringify(view?.choice ?? {})}|${saved ?? ''}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: said again when what it shows changes
  useEffect(() => {
    if (view) onShown?.({ choice: view.choice, version: saved })
  }, [shownKey])
  // while it is being made, ask again until it is done
  useEffect(() => {
    if (view?.state !== 'making') return
    const t = setTimeout(() => void load(), 1500)
    return () => clearTimeout(t)
  }, [view, load])
  const choice = view?.choice ?? picks
  const pick = (key: string, v: string) => {
    setSaved(null)
    change({
      records: {
        [table]: { ...kept, picks: { ...kept.picks, [tab.id]: { ...picks, [key]: v } } },
      },
    })
  }
  const regenerate = () =>
    act(async () => {
      setSaved(null)
      setView(await api.post<TabView>(`${base}/make`, { choice }))
    })
  // the words shown now, the person's own edit in place of what it changed
  const shownWords = useRef<Record<string, string>>({})
  const edited = (next: TabView) => {
    setView(next)
    setDrawn((d) => d + 1)
  }
  const saveWords = async (key: string, text: string) =>
    act(async () => {
      shownWords.current[key] = text
      edited(await api.post<TabView>(`${base}/draft`, { choice, from: saved, key, value: text }))
    })
  const discard = () =>
    act(async () => {
      shownWords.current = {}
      edited(await api.post<TabView>(`${base}/draft/discard`, { choice, from: saved }))
    })
  const saveVersion = (name: string) =>
    act(async () => {
      const v = await api.post<TabView>(`${base}/versions`, {
        choice,
        from: saved,
        name,
        words: {},
      })
      shownWords.current = {}
      setNaming(null)
      setSaved(v.showing)
      edited(v)
    })
  const made = view?.made
  const making = view?.state === 'making'
  const shown = saved ? view?.versions.find((x) => x.id === saved) : undefined
  // a value as it is typed back: words as they are, money as $31,900, a number as itself
  const words = (key: string): string | null => {
    if (key in shownWords.current) return shownWords.current[key] ?? null
    const v = made?.values[key]?.value
    return v == null ? '' : typeof v === 'object' && 'amount' in v ? typedMoney(v) : String(v)
  }
  const deleteVersion = async () => {
    if (!deleting) return false
    const v = await api.post<TabView>(`${base}/versions/${deleting.id}/delete`, { choice })
    if (saved === deleting.id) setSaved(null)
    edited(v)
    return true
  }
  const status = view?.draft
    ? 'Edited, not saved'
    : shown
      ? `${shown.origin === 'edited' ? 'Edited' : 'Saved'} by ${shown.by}, ${dateWords(shown.madeAt, 'day-clock')}`
      : made
        ? `As of ${dateWords(made.madeAt, 'day-clock')}${made.madeBy.startsWith('automation:') ? `, by ${view?.by}` : ''}`
        : ''
  const head = (
    <>
      {view?.choosers.map((c) => (
        <span key={c.key} className="flex shrink-0 items-center gap-1.5 text-ink-3 text-md">
          {/* the side panel is narrow: the pickers alone, their names in their labels */}
          {!narrow && c.label}
          <Select
            value={c.picked}
            aria-label={c.label}
            onChange={(e) => pick(c.key, e.target.value)}
            className="h-7 w-auto text-ink"
          >
            {c.options.map((o) => (
              <option key={o} value={o}>
                {c.words[o] ?? o}
              </option>
            ))}
          </Select>
        </span>
      ))}
      {!!view?.versions.length && (
        <span className="flex shrink-0 items-center gap-1.5 text-ink-3 text-md">
          {!narrow && 'Version'}
          <Select
            value={saved ?? ''}
            aria-label="Version"
            onChange={(e) => {
              setDeleting(null)
              setSaved(e.target.value || null)
            }}
            className="h-7 w-auto text-ink"
            // a right-click on a saved version's line deletes it, asked in a dialog
            itemMenu={(id, close) => {
              const x = view.versions.find((v) => v.id === id)
              return (
                x && (
                  <DeleteItem
                    onClick={() => {
                      close()
                      setDeleting({ id: x.id, name: x.name })
                    }}
                  />
                )
              )
            }}
          >
            <option value="">Latest</option>
            {view.versions.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </span>
      )}
      {naming === null ? (
        <span className="min-w-0 truncate text-ink-3 text-sm" data-tip={status || undefined}>
          {status}
        </span>
      ) : (
        <span className="flex min-w-0 items-center gap-1.5">
          <Field
            // biome-ignore lint/a11y/noAutofocus: Save version asks for its name here, at once
            autoFocus
            aria-label="Name this version"
            placeholder="Name this version"
            value={naming}
            onChange={(e) => setNaming(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && naming.trim()) void saveVersion(naming.trim())
              if (e.key === 'Escape') setNaming(null)
            }}
            className="h-7 w-56 min-w-0"
          />
          <SaveCancel
            busy={busy}
            ready={!!naming.trim()}
            onSave={() => void saveVersion(naming.trim())}
            onCancel={() => setNaming(null)}
          />
        </span>
      )}
      {view?.changed && (
        <span
          className="flex shrink-0 items-center text-warn"
          role="img"
          aria-label={`Figures changed since this was ${shown ? 'saved' : 'made'}`}
          data-tip={`Figures changed since this was ${shown ? 'saved' : 'made'}`}
        >
          <AlertTriangle className="size-3.5" />
        </span>
      )}
    </>
  )
  const acts = view?.draft ? (
    naming === null && (
      <>
        {saved ? (
          // a saved version edited is saved again under its own name
          <Button size="sm" variant="primary" busy={busy} onClick={() => void saveVersion('')}>
            Save
          </Button>
        ) : (
          <Button size="sm" variant="primary" onClick={() => setNaming('')}>
            Save version
          </Button>
        )}
        <Button size="sm" variant="ghost" busy={busy} onClick={() => void discard()}>
          Discard
        </Button>
      </>
    )
  ) : saved ? null : narrow ? (
    <Button
      size="sm"
      variant="ghost"
      aria-label="Regenerate"
      data-tip={view?.needs ?? 'Regenerate'}
      disabled={!!view?.needs}
      busy={busy || making}
      onClick={regenerate}
    >
      {!(busy || making) && <RefreshCw className="size-3.5" />}
    </Button>
  ) : (
    <Button
      size="sm"
      busy={busy || making}
      disabled={!!view?.needs}
      data-tip={view?.needs ?? undefined}
      onClick={regenerate}
    >
      {!(busy || making) && <RefreshCw className="size-3.5" />}
      Regenerate
    </Button>
  )
  const under = (
    <>
      {/* a saved version deleted for good, asked in the window's one dialog (R3) */}
      <Confirm
        open={!!deleting}
        title={`Delete “${deleting?.name ?? ''}”?`}
        yes="Delete"
        done={{ words: `“${deleting?.name ?? ''}” is deleted.` }}
        onClose={() => setDeleting(null)}
        onYes={deleteVersion}
      >
        This saved version goes for good. The latest, and the other versions, stay as they are.
      </Confirm>
      <Refusal words={problem} />
      {/* what it relies on is gone: it keeps its last result and makes nothing new (step 6) */}
      {view?.needs && <p className="text-md text-warn">{view.needs}</p>}
      {!saved && view?.state === 'failed' ? (
        <Failed
          words={`Could not make this${view.at ? ` at ${dateWords(view.at, 'clock')}` : ''}: ${view.words ?? 'no reason given.'}`}
          onRetry={regenerate}
        />
      ) : !saved && view?.state === 'cannot' ? (
        <p className="text-ink-2 text-md">{view.words}</p>
      ) : null}
    </>
  )
  if (made)
    return (
      <PageView
        m={m}
        page={page}
        version={version + Date.parse(made.madeAt) + drawn}
        record={row}
        choice={view?.choice}
        saved={saved}
        head={head}
        acts={acts}
        under={under}
        tabValueUrl={(key) => `${base}/values/${encodeURIComponent(key)}?${q}`}
        rowTable={table}
        onRan={() => {
          remake.current = true
        }}
        // a page's ask button: about this tab, as the person sees it
        about={{ kind: 'tab', row, tab: tab.id, choice, ...(saved ? { version: saved } : {}) }}
        tabWords={{ of: words, save: saveWords }}
      />
    )
  // nothing made yet for this choice: the same head line, and the page's place says why
  return (
    <div>
      <div className="flex max-w-page items-center gap-x-3 px-7 pt-4">
        {head}
        <span className="flex-1" />
        {view && view.state !== 'cannot' && acts}
      </div>
      <div className="max-w-page px-7 pt-4">
        {view?.state === 'failed' || view?.state === 'cannot' ? (
          under
        ) : (
          <Busy className="text-ink-3 text-md">Making this tab</Busy>
        )}
      </div>
    </div>
  )
}
