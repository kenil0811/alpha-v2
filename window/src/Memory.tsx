// What Alpha remembers, in Settings › Intelligence (memory step 1, call 11): every memory this
// person may read, as two short lists (ui-rules R8), Everyone here's and Yours, with a search line
// at the head. Each says when it was noted and who learned it, or who wrote it; Always read and For
// everyone are its two switches at its right; a double-click changes its words; Delete has Undo at
// the foot. Every agent reads these, so what one learned the others know.
import type { MemoriesView, MemoryView } from '@alpha/core/api'
import { useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { dateWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { SearchBox } from './ui/field.tsx'
import { ShortList } from './ui/shortlist.tsx'

// Its light line: when, and who learned or wrote it; the one agent that reads it, when only one does.
export function memorySub(m: MemoryView): string {
  const who = m.learnedBy
    ? `learned by ${m.learnedBy}`
    : m.writtenBy
      ? `written by ${m.writtenBy}`
      : ''
  return [`Noted ${dateWords(m.at, 'day')}`, who, m.onlyFor ? `only ${m.onlyFor} reads it` : '']
    .filter(Boolean)
    .join(' · ')
}

// Its two switches: read in every chat, and read for everyone here or only for this person.
export function MemorySwitches({ m, onChange }: { m: MemoryView; onChange: () => void }) {
  const { act } = useAct(onChange)
  const toggle = (on: boolean, words: string, tip: string, body: object) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => void act(() => api.post(`/api/memories/${m.id}`, body))}
      data-tip={tip}
      className={on ? 'text-accent text-sm' : 'text-ink-3 text-sm hover:text-ink'}
    >
      {words}
    </button>
  )
  return (
    <>
      {toggle(
        m.firm,
        'For everyone',
        m.firm ? 'Every agent reads it for everyone here' : 'Only your own chats read it',
        { firm: !m.firm },
      )}
      {toggle(
        m.essential,
        'Always read',
        m.essential
          ? 'Read at the start of every chat'
          : 'Found when it’s relevant; read it in every chat instead',
        { essential: !m.essential },
      )}
    </>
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
      title={firm ? 'Everyone here' : 'Yours'}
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
      controlsOf={(m) => <MemorySwitches m={m} onChange={load} />}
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
      <Refusal words={refused} />
    </div>
  )
}
