// What Alpha remembers, in Settings › Intelligence (memory step 1, call 11): every memory this
// person may read, as two short lists (ui-rules R8), Everyone and Yours, with a search line at the
// head. Each is its words and a light line saying, in plain words, when it was noted, who learned
// or wrote it, the row it is about and its last day; nothing sits beside it (Kenil, 1 Dec). A
// double-click changes its words; its ⋮ or a right-click makes it private or applies it for
// everyone, sets or clears its expiry date (its last day), or deletes it, each with Undo at the
// foot (Kenil's words, 1 Dec). Whether one is read in every chat is
// the agents' to say, never shown (Kenil, 1 Dec). Every agent reads these, so what one learned the
// others know. Under them, folded (L53), what nothing reads any more: Replaced, each saying what
// took its place, and Ended, each saying its last day (memory step 2).
import type { MemoriesView, MemoryView } from '@alpha/core/api'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { dateWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { DateField, parseDay } from './ui/date-field.tsx'
import { SearchBox } from './ui/field.tsx'
import { Fold } from './ui/fold.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { notify } from './ui/notice.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { type ListLine, ShortList } from './ui/shortlist.tsx'
import { SaveCancel } from './ui/yes-no.tsx'

// a last day, 2026-12-13, as it reads: 13 Dec
const dayOf = (day: string) => dateWords(`${day}T12:00:00`, 'day')

// An act on a memory: done, and the list loaded again; a refusal shows under the memory.
type Act = (fn: () => Promise<unknown>) => Promise<boolean>

// Its light line: when, and who learned or wrote it; the row it is about, a link that opens it
// beside; the one agent that reads it, when only one does; its last day, when it has one. With
// whose, the list it belongs to first, where both kinds share a list (an agent's page); with onRow,
// no row (its own page).
export function memorySub(m: MemoryView, whose = false, onRow = false): ReactNode {
  const who = m.learnedBy
    ? `learned by ${m.learnedBy}`
    : m.writtenBy
      ? `written by ${m.writtenBy}`
      : ''
  const parts: ReactNode[] = [
    whose ? (m.firm ? 'Everyone' : 'Yours') : '',
    `${whose ? 'noted' : 'Noted'} ${dateWords(m.at, 'day')}`,
    who,
    m.row && !onRow ? (
      <a key="row" href={`#/row/${m.row.id}`} className="hover:text-ink hover:underline">
        {m.row.name}
      </a>
    ) : (
      ''
    ),
    m.onlyFor ? `only ${m.onlyFor} reads it` : '',
    m.until ? `until ${dayOf(m.until)}` : '',
  ].filter(Boolean)
  return parts.flatMap((p, i) => (i ? [' · ', p] : [p]))
}

// Its expiry date (its last day), under it: picked, or typed with Enter or ✓, today or later, and
// kept at once; ✕ or Escape leaves it as it was.
function LastDay({ m, close, act }: { m: MemoryView; close: () => void; act: Act }) {
  const [day, setDay] = useState(m.until ?? '')
  const keep = (to = day) =>
    void act(() => api.post(`/api/memories/${m.id}`, { until: to || null })).then(
      (ok) => ok && close(),
    )
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape leaves the day as it was
    <div
      className="flex items-center gap-2"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close()
      }}
    >
      <span className="text-ink-3 text-sm">Expiry date</span>
      <DateField
        autoFocus
        aria-label="Expiry date"
        value={day}
        from={parseDay('today') ?? ''}
        onChange={(v) => {
          setDay(v)
          keep(v)
        }}
        className="w-40"
      />
      <SaveCancel onSave={() => keep()} onCancel={close} />
    </div>
  )
}

// Its lines in ⋮ and on a right-click: private or for everyone, and its expiry date set or
// cleared; each change said at the foot with Undo.
export function memoryLines(m: MemoryView, onChange: () => void): ListLine[] {
  const post = (body: object) => () => api.post(`/api/memories/${m.id}`, body).then(onChange)
  return [
    {
      label: m.firm ? 'Make private' : 'Apply for everyone',
      done: m.firm ? 'Made private: only your chats read it.' : 'Applied for everyone.',
      run: post({ firm: !m.firm }),
      undo: () => void post({ firm: m.firm })(),
    },
    {
      label: m.until ? 'Change expiry date…' : 'Set expiry date…',
      opens: (close, act) => (
        <LastDay m={m} close={close} act={(fn) => act(() => fn().then(onChange))} />
      ),
    },
    ...(m.until
      ? [
          {
            label: 'Clear expiry date',
            done: 'The expiry date is cleared.',
            run: post({ until: null }),
            undo: () => void post({ until: m.until })(),
          },
        ]
      : []),
  ]
}

// What nothing reads any more, folded at the page's foot with its count: each with what replaced
// it, or its last day; Delete has Undo at the foot, as above.
function PastFold({
  title,
  items,
  subOf,
  onChange,
}: {
  title: string
  items: MemoryView[]
  subOf: (m: MemoryView) => string
  onChange: () => void
}) {
  const { act } = useAct(onChange)
  if (!items.length) return null
  return (
    <Fold
      summary={
        <span>
          {title} <span className="tabular-nums">{items.length}</span>
        </span>
      }
    >
      <List className="mt-2">
        {items.map((m) => (
          <Row
            key={m.id}
            wrap
            title={<span className="font-normal text-ink-2">{m.text}</span>}
            sub={subOf(m)}
            actions={
              <More label={`More for “${m.text}”`}>
                {(close) => (
                  <DeleteItem
                    onClick={() => {
                      close()
                      void act(() => api.post(`/api/memories/${m.id}/remove`)).then(
                        (ok) =>
                          ok &&
                          notify({
                            words: 'The memory is deleted.',
                            undo: () => void api.post(`/api/memories/${m.id}/back`).then(onChange),
                          }),
                      )
                    }}
                  />
                )}
              </More>
            }
          />
        ))}
      </List>
    </Fold>
  )
}

export function MemoryPage({ version }: { version: number }) {
  const [view, setView] = useState<MemoriesView | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [words, setWords] = useState('')
  const load = useCallback(
    () =>
      api.get<MemoriesView>('/api/memories').then(
        (v) => {
          setView(v)
          setProblem(null)
        },
        (e) => setProblem(wordsOf(e)),
      ),
    [],
  )
  useEffect(() => {
    if (version >= 0) void load()
  }, [load, version])
  const { problem: refused } = useAct(load)
  const shown = (list: MemoryView[] | undefined) =>
    list?.filter((m) => m.text.toLowerCase().includes(words.trim().toLowerCase())) ?? null
  const part = (firm: boolean) => (
    <ShortList
      title={firm ? 'Everyone' : 'Yours'}
      about={
        firm
          ? 'Every agent reads these, for everyone here.'
          : 'Every agent reads these in your chats alone.'
      }
      items={shown(firm ? view?.firm : view?.yours)}
      keyOf={(m) => m.id}
      wordsOf={(m) => m.text}
      subOf={(m) => memorySub(m)}
      addLabel={firm ? 'Add a memory for everyone' : 'Add a memory of your own'}
      onAdd={(text) => api.post('/api/memories', { text, firm }).then(load)}
      onEdit={(m, text) => api.post(`/api/memories/${m.id}`, { text }).then(load)}
      linesOf={(m) => memoryLines(m, load)}
      failed={problem}
      onRetry={() => void load()}
      remove={{
        done: 'The memory is deleted.',
        run: (m) => api.post(`/api/memories/${m.id}/remove`).then(load),
        undo: (m) => void api.post(`/api/memories/${m.id}/back`).then(load),
      }}
    />
  )
  return (
    <div className="flex flex-col gap-6">
      <SearchBox words={words} onWords={setWords} label="Search memory" />
      {part(true)}
      {part(false)}
      <div className="flex flex-col gap-3">
        <PastFold
          title="Replaced"
          items={shown(view?.replaced) ?? []}
          subOf={(m) =>
            `Replaced ${m.replacedAt ? dateWords(m.replacedAt, 'day') : ''}${m.replacedBy ? ` by “${m.replacedBy}”` : ''}`
          }
          onChange={load}
        />
        <PastFold
          title="Ended"
          items={shown(view?.ended) ?? []}
          subOf={(m) =>
            `Last day ${m.until ? dayOf(m.until) : ''} · noted ${dateWords(m.at, 'day')}`
          }
          onChange={load}
        />
      </div>
      <Refusal words={refused} />
    </div>
  )
}

// What Alpha remembers about one row, on its page's Summary (memory step 4): the memories on it with
// who learned them, each changed as on the Memory page; Add writes one about it, the firm's. With
// none, only its Add.
export function RowMemory({ row, version }: { row: string; version: number }) {
  const [items, setItems] = useState<MemoryView[] | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const load = useCallback(
    () =>
      api.get<MemoryView[]>(`/api/rows/${row}/memories`).then(
        (v) => {
          setItems(v)
          setProblem(null)
        },
        (e) => setProblem(wordsOf(e)),
      ),
    [row],
  )
  useEffect(() => {
    if (version >= 0) void load()
  }, [load, version])
  return (
    <ShortList
      bare
      title="Memory"
      items={items}
      keyOf={(m) => m.id}
      wordsOf={(m) => m.text}
      subOf={(m) => memorySub(m, false, true)}
      addLabel="Add a memory about this row"
      onAdd={(text) => api.post(`/api/rows/${row}/memories`, { text }).then(load)}
      onEdit={(m, text) => api.post(`/api/memories/${m.id}`, { text }).then(load)}
      linesOf={(m) => memoryLines(m, load)}
      failed={problem}
      onRetry={() => void load()}
      remove={{
        done: 'The memory is deleted.',
        run: (m) => api.post(`/api/memories/${m.id}/remove`).then(load),
        undo: (m) => void api.post(`/api/memories/${m.id}/back`).then(load),
      }}
    />
  )
}
