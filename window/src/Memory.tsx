// What Alpha remembers, in Settings › Intelligence (memory step 1, call 11): every memory this
// person may read, as two short lists (ui-rules R8), Everyone and Yours, with a search line at the
// head. Each says when it was noted and who learned it, or who wrote it, and its last day when it
// has one; Always read and Until are its controls at its right; a double-click changes its words;
// its ⋮ (or a right-click) moves it to the other list or deletes it, each with Undo at the foot.
// Every agent reads these, so what one learned the others know. Under them, folded (L53), what
// nothing reads any more: Replaced, each saying what took its place, and Ended, each saying its
// last day (memory step 2).
import type { MemoriesView, MemoryView } from '@alpha/core/api'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { dateWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { DateField, parseDay } from './ui/date-field.tsx'
import { SearchBox } from './ui/field.tsx'
import { Fold } from './ui/fold.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { notify } from './ui/notice.tsx'
import { DeleteItem, Popover } from './ui/popover.tsx'
import { ShortList } from './ui/shortlist.tsx'

// a last day, 2026-12-13, as it reads: 13 Dec
const dayOf = (day: string) => dateWords(`${day}T12:00:00`, 'day')

// An act on a memory: done, and the list loaded again; a refusal shows under the memory.
type Act = (fn: () => Promise<unknown>) => Promise<boolean>

// Its light line: when, and who learned or wrote it; the one agent that reads it, when only one
// does; its last day, when it has one. With whose, whose it is too, where both kinds share a list
// (an agent's page).
export function memorySub(m: MemoryView, whose = false): string {
  const who = m.learnedBy
    ? `learned by ${m.learnedBy}`
    : m.writtenBy
      ? `written by ${m.writtenBy}`
      : ''
  return [
    whose ? (m.firm ? 'For everyone' : 'Yours') : '',
    `${whose ? 'noted' : 'Noted'} ${dateWords(m.at, 'day')}`,
    who,
    m.onlyFor ? `only ${m.onlyFor} reads it` : '',
    m.until ? `until ${dayOf(m.until)}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

// Its line in ⋮ and on a right-click: to the other list, Undo at the foot moving it back.
export function memoryLines(m: MemoryView, onChange: () => void) {
  const move = (firm: boolean) => () => api.post(`/api/memories/${m.id}`, { firm }).then(onChange)
  return [
    {
      label: m.firm ? 'Move to Yours' : 'Move to Everyone',
      done: m.firm ? 'Moved to Yours.' : 'Moved to Everyone.',
      run: move(!m.firm),
      undo: () => void move(m.firm)(),
    },
  ]
}

// Its last day: picked on a small calendar or typed, today or later, or taken off with No end.
function MemoryUntil({ m, act }: { m: MemoryView; act: Act }) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const set = (until: string | null) => {
    setOpen(false)
    void act(() => api.post(`/api/memories/${m.id}`, { until }))
  }
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-pressed={!!m.until}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        data-tip={
          m.until
            ? 'Its last day: after it, nothing reads it'
            : 'Give it a last day, for a fact that ends'
        }
        className={m.until ? 'text-accent text-sm' : 'text-ink-3 text-sm hover:text-ink'}
      >
        {m.until ? `Until ${dayOf(m.until)}` : 'Until'}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} align="end">
        <div className="flex items-center gap-2 p-2">
          <DateField
            aria-label="Its last day"
            value={m.until ?? ''}
            from={parseDay('today') ?? ''}
            onChange={(v) => set(v || null)}
            className="w-40"
          />
          {m.until && (
            <Button size="sm" onClick={() => set(null)}>
              No end
            </Button>
          )}
        </div>
      </Popover>
    </>
  )
}

// Its controls at its right: read in every chat (Always read), and its last day (Until).
export function MemoryControls({ m, act }: { m: MemoryView; act: Act }) {
  return (
    <>
      <button
        type="button"
        aria-pressed={m.essential}
        onClick={() =>
          void act(() => api.post(`/api/memories/${m.id}`, { essential: !m.essential }))
        }
        data-tip={
          m.essential
            ? 'Read at the start of every chat'
            : 'Found when it’s relevant; read it in every chat instead'
        }
        className={m.essential ? 'text-accent text-sm' : 'text-ink-3 text-sm hover:text-ink'}
      >
        Always read
      </button>
      <MemoryUntil m={m} act={act} />
    </>
  )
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
      controlsOf={(m, act) => <MemoryControls m={m} act={(fn) => act(() => fn().then(load))} />}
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
