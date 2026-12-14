// What the person is looking for among a table's rows (the kit format's ranks; rules W23; ui-rules T36;
// Kenil, 14 Dec, from his yes to the drawing): what a row must have, then what makes it better, the
// most important first, in their own words; beside them the rows that fit best, each with the lines it
// meets, misses or does not say. A change shows what it does to those rows before it is saved, and
// Save keeps the whole list at once, with Undo. There are no points anywhere.
import type { FitRowView, FitView } from '@alpha/core/api'
import { GripVertical } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, wordsOf } from '../api.ts'
import { Refusal } from '../ui/act.tsx'
import { Busy } from '../ui/busy.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { Failed, useLoad } from '../ui/failed.tsx'
import { Field } from '../ui/field.tsx'
import { List } from '../ui/list.tsx'
import { More } from '../ui/more.tsx'
import { NewLine } from '../ui/new-line.tsx'
import { notify } from '../ui/notice.tsx'
import { Part } from '../ui/part.tsx'
import { Pill } from '../ui/pill.tsx'
import { DeleteItem, MenuItem, MenuLine } from '../ui/popover.tsx'
import { Empty } from '../ui/section.tsx'
import { Waiting } from '../ui/waiting.tsx'
import { SaveCancel } from '../ui/yes-no.tsx'
import { type Line, linesOf, moved, sameLines, suggested, withLine } from './draft.ts'
import { Mark } from './marks.tsx'

export function FitPage({ id, version }: { id: string; version: number }) {
  const { data, failed, retry } = useLoad<FitView>(`/api/fit/${id}`, version)
  const [saved, setSaved] = useState<FitView | null>(null)
  const [tried, setTried] = useState<FitView | null>(null)
  const [draft, setDraft] = useState<Line[] | null>(null)
  const [busy, setBusy] = useState<'trying' | 'saving' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const turn = useRef(0)

  // the lines as they would be, held to the rows that fit best; only the newest answer counts
  const change = useCallback(
    (next: Line[], from: FitView) => {
      const at = ++turn.current
      setProblem(null)
      if (sameLines(next, linesOf(from))) {
        setDraft(null)
        setTried(null)
        setBusy(null)
        return
      }
      setDraft(next)
      setBusy('trying')
      api.post<FitView>(`/api/fit/${id}/try`, { lines: next }).then(
        (v) => {
          if (at !== turn.current) return
          setTried(v)
          setBusy(null)
        },
        (err) => {
          if (at !== turn.current) return
          setProblem(wordsOf(err))
          setBusy(null)
        },
      )
    },
    [id],
  )
  useEffect(() => {
    if (!data) return
    setSaved(data)
    const l = suggested(id)
    if (l) change(withLine(linesOf(data), l), data)
  }, [data, id, change])

  if (failed && !saved) return <Failed className="p-7" words={failed} onRetry={retry} />
  if (!saved) return <Waiting />
  const lines = draft ?? linesOf(saved)
  const shown = tried ?? saved
  const cancel = () => change(linesOf(saved), saved)
  const save = async () => {
    const was = linesOf(saved)
    setBusy('saving')
    setProblem(null)
    try {
      const v = await api.post<FitView>(`/api/fit/${id}/save`, { lines })
      turn.current++
      setSaved(v)
      setDraft(null)
      setTried(null)
      notify({
        words: `${saved.name} is saved.`,
        undo: () =>
          void api
            .post<FitView>(`/api/fit/${id}/save`, { lines: was })
            .then(setSaved, () => retry()),
      })
    } catch (err) {
      setProblem(wordsOf(err))
    } finally {
      setBusy(null)
    }
  }
  const one = { lines, saved, shown, onChange: (l: Line[]) => change(l, saved) }
  const what = saved.measured.name.toLowerCase()
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid max-w-page items-start gap-5 px-7 py-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <Heading
              {...one}
              under={saved.drops}
              about={`One of ${what} that misses a line here is dropped.`}
            />
            <Heading
              {...one}
              under={saved.prefers}
              numbered
              about={`These decide which of ${what} come first, the most important line at the top.`}
            />
          </div>
          <Effect view={shown} trying={busy === 'trying'} changed={!!draft} />
        </div>
      </div>
      {draft && (
        <div className="flex min-h-13 shrink-0 items-center gap-3 border-line border-t bg-surface px-7">
          <Button variant="primary" busy={busy === 'saving'} disabled={!!busy} onClick={save}>
            Save
          </Button>
          <Button variant="ghost" disabled={busy === 'saving'} onClick={cancel}>
            Cancel
          </Button>
          <Refusal words={problem} />
          {!problem && !busy && tried?.change && (
            <span className="text-ink-2 text-md">{effectWords(tried)}</span>
          )}
        </div>
      )}
    </div>
  )
}

// What saving would do, in a line: what goes, what comes back, how many move among those shown.
export function effectWords(v: FitView): string {
  const c = v.change
  if (!c) return ''
  const said = [
    c.out ? `${c.out} dropped` : '',
    c.back ? `${c.back} back in` : '',
    c.moved ? `${c.moved} in another place` : '',
  ].filter(Boolean)
  return `${said.join(', ') || 'Nothing changes'}, tried on the ${c.tried} that fit best.`
}

// One heading's lines: typed, changed, moved by hand or from the menu, and dropped on from the other.
function Heading({
  under,
  about,
  numbered = false,
  lines,
  saved,
  shown,
  onChange,
}: {
  under: string
  about: string
  numbered?: boolean
  lines: Line[]
  saved: FitView
  shown: FitView
  onChange: (lines: Line[]) => void
}) {
  const [adding, setAdding] = useState(false)
  const [over, setOver] = useState<number | 'end' | null>(null)
  const mine = lines.flatMap((l, i) => (l.under === under ? [i] : []))
  const other = under === saved.drops ? saved.prefers : saved.drops
  const take = (from: string, before: number | null) => {
    setOver(null)
    if (from !== '') onChange(moved(lines, Number(from), under, before))
  }
  const DRAG = 'text/x-alpha-line'
  return (
    <Part
      title={under}
      about={about}
      action={
        <Button size="sm" onClick={() => setAdding(true)}>
          Add
        </Button>
      }
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a line dropped under this heading; its menu moves it by keyboard */}
      <div
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(DRAG)) return
          e.preventDefault()
          setOver('end')
        }}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => take(e.dataTransfer.getData(DRAG), null)}
        className={cn('rounded-lg', over === 'end' && 'bg-accent-soft')}
      >
        {!mine.length && !adding && <Empty>No line here yet.</Empty>}
        <List>
          {mine.map((i, n) => (
            <OneLine
              key={lines[i]?.key ?? lines[i]?.words}
              line={lines[i] as Line}
              number={numbered ? n + 1 : null}
              says={countOf(shown, lines[i] as Line, under === saved.drops)}
              fresh={
                !saved.lines.some((x) => x.key === lines[i]?.key && x.words === lines[i]?.words)
              }
              over={over === i}
              drag={{
                onDragStart: (e) => {
                  e.dataTransfer.setData(DRAG, String(i))
                  e.dataTransfer.effectAllowed = 'move'
                },
                onDragOver: (e) => {
                  if (!e.dataTransfer.types.includes(DRAG)) return
                  e.preventDefault()
                  e.stopPropagation()
                  setOver(i)
                },
                onDrop: (e) => {
                  e.stopPropagation()
                  take(e.dataTransfer.getData(DRAG), i)
                },
                onDragEnd: () => setOver(null),
              }}
              onWords={(words) => onChange(lines.with(i, { ...(lines[i] as Line), words }))}
              onUp={n > 0 ? () => onChange(moved(lines, i, under, mine[n - 1] ?? null)) : null}
              onDown={
                n < mine.length - 1
                  ? () => onChange(moved(lines, i, under, mine[n + 2] ?? null))
                  : null
              }
              other={other}
              onOther={() => onChange(moved(lines, i, other, null))}
              onDelete={() => onChange(lines.filter((_, x) => x !== i))}
            />
          ))}
          {adding && (
            <NewLine
              label={`A line under ${under}`}
              onKeep={async (words) => onChange(withLine(lines, { key: null, under, words }))}
              onClose={() => setAdding(false)}
            />
          )}
        </List>
      </div>
    </Part>
  )
}

// How many rows a line counts for, said the way it matters: those it puts out, or those that meet it.
function countOf(v: FitView, l: Line, must: boolean): string | null {
  const on = v.lines.find((x) => x.key === l.key && x.words === l.words)
  if (!on) return null
  return must ? `${on.misses || 'none'} miss it` : `${on.meets || 'none'} meet it`
}

type Drag = Pick<
  React.DOMAttributes<HTMLDivElement>,
  'onDragStart' | 'onDragOver' | 'onDrop' | 'onDragEnd'
>
function OneLine({
  line,
  number,
  says,
  fresh,
  over,
  drag,
  onWords,
  onUp,
  onDown,
  other,
  onOther,
  onDelete,
}: {
  line: Line
  number: number | null
  says: string | null
  fresh: boolean // not saved as it reads now
  over: boolean // a line is held over it
  drag: Drag
  onWords: (words: string) => void
  onUp: (() => void) | null
  onDown: (() => void) | null
  other: string
  onOther: () => void
  onDelete: () => void
}) {
  const [words, setWords] = useState<string | null>(null)
  const keep = () => {
    const w = words?.trim()
    setWords(null)
    if (w && w !== line.words) onWords(w)
  }
  if (words !== null)
    return (
      <div className="flex items-center gap-1 border-hair border-t px-4 py-2 first:border-t-0">
        <Field
          autoFocus
          aria-label={`Change “${line.words}”`}
          value={words}
          className="w-full min-w-0 flex-1 text-md"
          onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') keep()
            if (e.key === 'Escape') setWords(null)
          }}
        />
        <SaveCancel onSave={keep} onCancel={() => setWords(null)} />
      </div>
    )
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dragged by the pointer; its menu moves it by keyboard
    <div
      draggable
      {...drag}
      className={cn(
        'group/row flex min-h-11 cursor-grab items-center gap-2.5 border-hair border-t px-4 py-2 first:border-t-0 active:cursor-grabbing',
        over && 'shadow-[inset_0_2px_0_var(--accent)]',
      )}
    >
      {number === null ? (
        <GripVertical aria-hidden className="size-3.5 shrink-0 text-ink-3" />
      ) : (
        <span className="w-3.5 shrink-0 text-center text-ink-3 text-sm tabular-nums">{number}</span>
      )}
      <button
        type="button"
        data-tip="Double-click to change it"
        onDoubleClick={() => setWords(line.words)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'F2') setWords(line.words)
        }}
        className="min-w-0 flex-1 cursor-[inherit] text-left text-base text-ink"
      >
        {line.words}
      </button>
      {fresh && <Pill tone="accent">Not saved</Pill>}
      {says && <span className="shrink-0 text-ink-3 text-sm tabular-nums">{says}</span>}
      <More label={`More for “${line.words}”`}>
        {(close) => {
          const then = (act: () => void) => () => {
            close()
            act()
          }
          return (
            <>
              <MenuItem onClick={then(() => setWords(line.words))}>Change it</MenuItem>
              <MenuItem
                reason={onUp ? undefined : 'It is the first already.'}
                onClick={then(onUp ?? (() => undefined))}
              >
                Move up
              </MenuItem>
              <MenuItem
                reason={onDown ? undefined : 'It is the last already.'}
                onClick={then(onDown ?? (() => undefined))}
              >
                Move down
              </MenuItem>
              <MenuItem onClick={then(onOther)}>Move to {other}</MenuItem>
              <MenuLine />
              <DeleteItem onClick={then(onDelete)} />
            </>
          )
        }}
      </More>
    </div>
  )
}

// The rows that fit best, the best first, as the lines on screen have them.
function Effect({ view, trying, changed }: { view: FitView; trying: boolean; changed: boolean }) {
  const what = view.measured.name.toLowerCase()
  return (
    <Part
      title={changed ? `What this does to your ${what}` : `Your ${what}, the best fit first`}
      about={`The ${view.rows.length} that fit best, held to the lines. A change shows here before you save it.`}
      action={trying ? <Busy className="text-ink-3 text-sm">Checking them</Busy> : undefined}
    >
      {!view.rows.length ? (
        <Empty>{`Alpha has not looked at any of your ${what} yet.`}</Empty>
      ) : (
        <List className={cn('transition-opacity', trying && 'opacity-50')}>
          {view.rows.map((r) => (
            <FitRow key={r.id} row={r} view={view} />
          ))}
        </List>
      )}
    </Part>
  )
}

const MOVED = {
  out: { words: 'Dropped', tone: 'bad' },
  back: { words: 'Back in', tone: 'good' },
  up: { words: 'Moves up', tone: 'good' },
  down: { words: 'Moves down', tone: 'warn' },
} as const
const TONES = ['good', 'accent', undefined] as const

function FitRow({ row: r, view }: { row: FitRowView; view: FitView }) {
  const said = r.was
    ? MOVED[r.was]
    : r.match === null
      ? { words: 'Dropped', tone: 'bad' as const }
      : { words: view.matches[r.match] ?? '', tone: TONES[r.match] }
  return (
    <div className="flex flex-col gap-1.5 border-hair border-t px-4 py-3 first:border-t-0">
      <div className="flex items-start gap-3">
        <a
          href={`#/row/${r.id}`}
          className="min-w-0 flex-1 font-medium text-base text-ink hover:underline"
        >
          {r.name}
        </a>
        {said.words && <Pill {...(said.tone ? { tone: said.tone } : {})}>{said.words}</Pill>}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-ink-2">
        {view.lines.map((l, i) => {
          const mark = r.marks[i]
          // one it must have and meets, or does not say, goes without saying
          if (!mark || (l.under === view.drops && mark.verdict !== 'no')) return null
          return (
            <Mark
              key={l.key ?? l.words}
              mark={mark}
              words={mark.verdict === 'no' && mark.why ? `${l.words} (${mark.why})` : l.words}
              small
            />
          )
        })}
      </div>
      {r.decided && (
        <p className="text-ink-3 text-sm">
          {r.was ? `${r.decided} already, so it stays so` : r.decided}
        </p>
      )}
    </div>
  )
}
