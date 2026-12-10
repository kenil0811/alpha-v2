// A row's discussion (A8): one line for each thing said on the row, oldest first, with who said it
// and when, and a box at the foot. Enter says it and Shift+Enter starts a new line; @ and a few
// letters mention a person or a row (ui/mention.tsx). Anyone signed in may change or delete any
// line (Kenil's call 4), as a short list's entry (R8): a double-click changes it in place with the
// tick and the cross, ⋮ or a right-click has Change and Delete, and Delete goes at once with Undo
// at the foot; Logs keeps who did each, and Revert there puts it back. An agent's line says so.
import type { SayView } from '@alpha/core/api'
import { Bot, MessageSquare } from 'lucide-react'
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react'
import { api, listen, wordsOf } from '../api.ts'
import { dateWords } from '../time.ts'
import { Refusal, useAct } from './act.tsx'
import { Busy } from './busy.tsx'
import { Failed } from './failed.tsx'
import { MentionBox, MentionWords } from './mention.tsx'
import { More } from './more.tsx'
import { notify } from './notice.tsx'
import { DeleteItem, MenuItem, Popover } from './popover.tsx'
import { SaveCancel } from './yes-no.tsx'

export function Discussion({ row, onCount }: { row: string; onCount?: (n: number) => void }) {
  const [says, setSays] = useState<SayView[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const count = useRef(onCount)
  count.current = onCount
  const load = useCallback(
    () =>
      api.get<SayView[]>(`/api/rows/${row}/discussion`).then(
        (s) => {
          setSays(s)
          setFailed(null)
          count.current?.(s.length)
        },
        (e) => setFailed(wordsOf(e)),
      ),
    [row],
  )
  // what the other person says shows as they say it
  useEffect(() => {
    void load()
    return listen((e) => {
      if (e.type === 'lines') void load()
    })
  }, [load])
  return (
    <div className="flex flex-col gap-3">
      {failed && <Failed words={failed} onRetry={() => void load()} />}
      {says && says.length === 0 && <div className="text-ink-3 text-md">Nothing said yet.</div>}
      {says && says.length > 0 && (
        <div className="flex flex-col">
          {says.map((s) => (
            <SayLine key={s.id} say={s} onChange={() => void load()} />
          ))}
        </div>
      )}
      <SayBox row={row} onSaid={() => void load()} />
    </div>
  )
}

export function SayLine({ say, onChange }: { say: SayView; onChange: () => void }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const { busy, problem, act } = useAct()
  const keep = () => {
    const words = (editing ?? '').trim()
    if (!words || words === say.words) return setEditing(null)
    void act(() => api.post(`/api/says/${say.id}`, { words })).then((ok) => {
      if (ok) {
        setEditing(null)
        onChange()
      }
    })
  }
  const remove = () =>
    void act(() => api.post(`/api/says/${say.id}/remove`)).then((ok) => {
      if (!ok) return
      onChange()
      notify({
        words: 'The line is deleted.',
        undo: () => void api.post(`/api/says/${say.id}/back`).then(onChange),
      })
    })
  const lines = (close: () => void) => (
    <>
      <MenuItem
        onClick={() => {
          close()
          setEditing(say.words)
        }}
      >
        Change
      </MenuItem>
      <DeleteItem
        onClick={() => {
          close()
          remove()
        }}
      />
    </>
  )
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a right-click opens the same menu as ⋮ (T6)
    <div
      className="group/row flex gap-2 border-hair border-b py-2 last:border-b-0"
      onContextMenu={(e) => {
        if (editing !== null) return
        e.preventDefault()
        setMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-1.5 text-ink-3 text-sm">
          {say.by.kind !== 'person' && <Bot className="size-3.5" aria-hidden />}
          <span className="font-medium text-ink-2">{say.by.name}</span>
          <span>{dateWords(say.at, 'day-clock')}</span>
          {say.changed && (
            <span
              data-tip={`Changed by ${say.changed.by}, ${dateWords(say.changed.at, 'day-clock')}`}
            >
              · changed
            </span>
          )}
        </div>
        {editing !== null ? (
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <MentionBox
                autoFocus
                aria-label={`Change what ${say.by.name} said`}
                value={editing}
                rows={1}
                onChange={setEditing}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    keep()
                  }
                  if (e.key === 'Escape') setEditing(null)
                }}
                className="px-2.5 py-1.5 text-md"
              />
            </div>
            <SaveCancel busy={busy} onSave={keep} onCancel={() => setEditing(null)} />
          </div>
        ) : (
          // biome-ignore lint/a11y/noStaticElementInteractions: a double-click changes it in place (R8)
          <div data-tip="Double-click to change it" onDoubleClick={() => setEditing(say.words)}>
            <MentionWords words={say.words} className="text-md text-ink" />
          </div>
        )}
        {problem && <Refusal words={problem} />}
      </div>
      {editing === null && (
        <More label={`More for what ${say.by.name} said`} disabled={busy}>
          {lines}
        </More>
      )}
      <Popover point={menu} open={!!menu} onClose={() => setMenu(null)}>
        {lines(() => setMenu(null))}
      </Popover>
    </div>
  )
}

function SayBox({ row, onSaid }: { row: string; onSaid: () => void }) {
  const [text, setText] = useState('')
  const { busy, problem, act } = useAct()
  const send = () => {
    const words = text.trim()
    if (!words || busy) return
    void act(() => api.post(`/api/rows/${row}/discussion`, { words })).then((ok) => {
      if (!ok) return
      setText('')
      onSaid()
    })
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }
  return (
    <div className="flex flex-col gap-1">
      <MentionBox
        aria-label="Say something on this row"
        value={text}
        rows={1}
        onChange={setText}
        onKeyDown={onKey}
        disabled={busy}
        placeholder="Say something; @ to mention"
        className="px-3 py-2 text-md"
      />
      {busy && <Busy>Saying it…</Busy>}
      <Refusal words={problem} />
    </div>
  )
}

// A row's discussion in a list or on a card: how many lines and who spoke last, and on a card with
// room, the start of the last line, its links plain.
export function SaidOn({
  said,
  last = false,
}: {
  said: { count: number; last: string; words: string } | undefined
  last?: boolean
}) {
  if (!said?.count) return null
  const words = said.words.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ')
  return (
    <span className="flex min-w-0 items-center gap-1 text-ink-3 text-sm">
      <MessageSquare className="size-3.5 shrink-0" aria-hidden />
      <span className="shrink-0">
        {said.count === 1 ? '1 message' : `${said.count} messages`}, last from {said.last}
        {last ? ':' : ''}
      </span>
      {last && <span className="min-w-0 truncate text-ink-2">{words}</span>}
    </span>
  )
}
