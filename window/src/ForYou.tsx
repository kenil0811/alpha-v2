// For you on Home (A8): what reached this person from the others, newest first. A tag of them in
// a row's discussion or its notes, a row made theirs, a task given them; each line opens where it
// happened and is seen once opened. Lines not yet seen come first with a dot; the seen ones fold.
import type { ForYouLineView, ForYouView } from '@alpha/core/api'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { dateWords } from './time.ts'
import { useAct } from './ui/act.tsx'
import { Dot } from './ui/dot.tsx'
import { Fold } from './ui/fold.tsx'
import { Group } from './ui/groups.tsx'

const said = (l: ForYouLineView) =>
  l.kind === 'task'
    ? `${l.by} gave you a task`
    : l.kind === 'owner'
      ? `${l.by} made ${l.row?.name ?? 'a row'} yours`
      : `${l.by} tagged you on ${l.row?.name ?? 'a row'}`

const opens = (l: ForYouLineView) =>
  l.task && (l.kind === 'task' || !l.row) ? `#/tasks/${l.task}` : l.row ? `#/row/${l.row.id}` : '#/'

function Line({ line, onOpen }: { line: ForYouLineView; onOpen: (l: ForYouLineView) => void }) {
  return (
    <a
      href={opens(line)}
      onClick={() => onOpen(line)}
      className="flex items-start gap-2.5 border-hair border-t px-4 py-2.5 first:border-t-0 hover:bg-hover"
    >
      <span className="mt-2 w-2 shrink-0">{!line.seen && <Dot s="read" />}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={line.seen ? 'text-ink-2 text-md' : 'font-medium text-ink text-md'}>
          {said(line)}
        </span>
        <span className="truncate text-ink-3 text-sm">
          {line.kind === 'owner' ? `as its ${line.words}` : line.words}
          {line.row && line.kind !== 'tagged' && line.kind !== 'owner' ? ` · ${line.row.name}` : ''}
        </span>
      </span>
      <span className="shrink-0 text-ink-3 text-sm">{dateWords(line.at, 'day-clock')}</span>
    </a>
  )
}

export function useForYou(last: number | undefined): [ForYouView | null, () => void] {
  const [view, setView] = useState<ForYouView | null>(null)
  const load = useCallback(() => {
    api.get<ForYouView>('/api/for-you').then(setView, () => undefined)
  }, [])
  useEffect(() => {
    void last
    load()
  }, [load, last])
  return [view, load]
}

export function ForYou({ view, onChange }: { view: ForYouView; onChange: () => void }) {
  const seeing = useAct(onChange)
  const open = (l: ForYouLineView) => {
    if (!l.seen) void api.post('/api/for-you/seen', { id: l.id }).then(onChange, () => undefined)
  }
  const fresh = view.lines.filter((l) => !l.seen)
  const seen = view.lines.filter((l) => l.seen).slice(0, 10)
  return (
    <Group
      flush
      title="For you"
      count={fresh.length || undefined}
      action={
        fresh.length > 0 ? (
          <button
            type="button"
            className="text-ink-3 text-xs underline underline-offset-3 hover:text-ink disabled:opacity-50"
            disabled={seeing.busy}
            onClick={() => void seeing.act(() => api.post('/api/for-you/seen', {}))}
          >
            Mark all seen
          </button>
        ) : undefined
      }
    >
      {fresh.map((l) => (
        <Line key={l.id} line={l} onOpen={open} />
      ))}
      {fresh.length === 0 && <div className="px-4 py-3 text-ink-3 text-md">Nothing new.</div>}
      {seen.length > 0 && (
        <Fold className="border-hair border-t px-4 py-2 text-sm" summary={`Seen, ${seen.length}`}>
          {seen.map((l) => (
            <Line key={l.id} line={l} onOpen={open} />
          ))}
        </Fold>
      )}
    </Group>
  )
}
