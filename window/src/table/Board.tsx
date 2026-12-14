import type { FieldView, RowView, TableView as TableData } from '@alpha/core/api'
import { Eye, EyeOff } from 'lucide-react'
import { type DragEvent, useEffect, useRef, useState } from 'react'
import { api } from '../api.ts'
import { askForNew } from '../ask.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { cn } from '../ui/cn.ts'
import { SaidOn } from '../ui/discussion.tsx'
import { lift, settle } from '../ui/motion.ts'
import { Choice } from '../ui/pill.tsx'
import type { OnMenu } from './CardMenu.tsx'
import { ChoiceSelect } from './ChoiceSelect.tsx'
import { show } from './values.ts'

// The board: a column per choice, each row a card with its name and a few of its values, moved
// by setting its choice (the person's own word): dragged onto any other column, or picked below
// it. A card dragged near the board's left or right edge scrolls it, so a column out of sight
// takes it too. A board by a field its workflows set (auto) is read: its cards are not dragged.
// A card's name opens the row, as a row's first cell does in the table. New sits in the toolbar
// above it, as for every layout (TableView). A column is hidden from its header and waits at the
// board's right with its count, where a click shows it again; which ones is the list's, so Save keeps it.
// how near the board's edge a dragged card scrolls it, in pixels
const EDGE = 96
// how far a frame scrolls the board with a card held at its very edge
const SCROLL_PX = 16
const NONE: string[] = []

export function Board({
  data,
  by,
  rowsAt = `/api/tables/${data.id}/rows`,
  onOpen,
  onMenu,
  shown,
  folded = NONE,
  onFold,
}: {
  data: TableData
  by: FieldView
  shown?: FieldView[] | undefined // the list's columns, in its order: what a card shows
  rowsAt?: string // where a moved card's change goes: a kept list's rows when it is one
  onOpen: (row: string) => void
  onMenu?: OnMenu | undefined // a card's right-click: its row's menu
  folded?: string[] // the columns folded away at the right
  onFold?: (folded: string[]) => void
}) {
  const { busy, on, problem, act } = useAct()
  const [over, setOver] = useState<string | null>(null) // the column a card is dragged over
  const name = data.fields.find((f) => f.kind === 'text')
  // on a card: the list's first four columns that hold something for the row (a count of none, or
  // words too long for a card, left out; a list of a few columns takes a sentence), in the list's
  // order
  const others = (shown ?? data.fields).filter(
    (f) => f.id !== name?.id && f.id !== by.id && f.kind !== 'notes',
  )
  const holds = (f: FieldView, v: unknown) =>
    v !== null &&
    v !== undefined &&
    v !== '' &&
    !(Array.isArray(v) && !v.length) &&
    !(f.summary && Number(v) === 0) &&
    !(f.kind === 'text' && String(v).length > (others.length <= 8 ? 100 : 40))
  const cardFields = (r: RowView) => others.filter((f) => holds(f, r.values[f.slug])).slice(0, 4)
  const move = (row: string, value: string) =>
    act(() => api.post(`${rowsAt}/${row}`, { field: by.name, value }), row)
  const inColumn = (choice: string) => data.rows.filter((r) => (r.values[by.slug] ?? '') === choice)
  const away = by.choices.filter((c) => folded.includes(c))
  const columns = [...by.choices.filter((c) => !away.includes(c)), '']
  const strip = useRef<HTMLDivElement>(null)
  // the scroll under a card held near an edge: its speed (-1 to 1) and the frame that moves it. A
  // card held still is not heard from again, so the scroll goes on by itself until the card leaves
  // the edge or the board, the drag ends, or the board can go no further.
  const scroll = useRef({ speed: 0, frame: 0 })
  const stop = () => {
    scroll.current.speed = 0
    cancelAnimationFrame(scroll.current.frame)
    scroll.current.frame = 0
  }
  useEffect(() => stop, [])
  const edge = (e: DragEvent<HTMLDivElement>) => {
    const el = strip.current
    if (!el || !e.dataTransfer.types.includes('text/x-alpha-row')) return
    const box = el.getBoundingClientRect()
    const s = scroll.current
    s.speed =
      e.clientX > box.right - EDGE
        ? Math.min(1, (e.clientX - (box.right - EDGE)) / EDGE)
        : e.clientX < box.left + EDGE
          ? -Math.min(1, (box.left + EDGE - e.clientX) / EDGE)
          : 0
    if (!s.speed || s.frame) return
    const step = () => {
      const at = strip.current
      if (!s.speed || !at) return stop()
      const was = at.scrollLeft
      at.scrollLeft += s.speed * SCROLL_PX
      if (at.scrollLeft === was) return stop()
      s.frame = requestAnimationFrame(step)
    }
    s.frame = requestAnimationFrame(step)
  }
  return (
    // one scroll box filling the frame, so its sideways bar sits at the bottom however few cards
    <div className="flex min-h-0 flex-1 flex-col p-4">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a dragged card near an edge scrolls the board; each card's own picker moves it by keyboard */}
      <div
        ref={strip}
        onDragOver={edge}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) stop()
        }}
        className="scroll-shown flex min-h-0 flex-1 gap-3 overflow-auto pb-2"
      >
        {columns.map((choice) => {
          const rows = inColumn(choice)
          if (choice === '' && rows.length === 0) return null
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: a card dropped here takes this choice; each card's own picker does it by keyboard
            <div
              key={choice || 'none'}
              onDragOver={(e) => {
                if (!choice || !e.dataTransfer.types.includes('text/x-alpha-row')) return
                e.preventDefault()
                setOver(choice)
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null)
              }}
              onDrop={(e) => {
                setOver(null)
                stop()
                const [row, from] = e.dataTransfer.getData('text/x-alpha-row').split('\n')
                if (row && from !== choice) move(row, choice)
              }}
              className={cn(
                'group/column flex w-56 shrink-0 flex-col gap-2 rounded-lg p-1 outline-2 outline-transparent outline-dashed -outline-offset-2 transition-[background-color,outline-color] duration-120',
                over === choice && 'bg-accent-soft outline-accent-line',
              )}
            >
              <div className="flex h-6 items-center gap-1.5 px-1 text-sm text-ink-2">
                {choice ? (
                  <Choice of={by} value={choice} />
                ) : (
                  <span>No {by.name.toLowerCase()}</span>
                )}
                <span className="text-ink-3 tabular-nums">{rows.length}</span>
                {choice && onFold && columns.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Hide ${choice}`}
                    data-tip={`Hide ${choice}`}
                    onClick={() => onFold([...away, choice])}
                    className="ml-auto grid size-6 place-items-center rounded-sm text-ink-3 opacity-0 hover:bg-hover hover:text-ink focus:opacity-100 group-hover/column:opacity-100 pointer-coarse:opacity-100"
                  >
                    <EyeOff className="size-3.5" />
                  </button>
                )}
              </div>
              {rows.map((r) => (
                // biome-ignore lint/a11y/noStaticElementInteractions: dragged by the pointer; the picker below moves it by keyboard
                <div
                  key={r.id}
                  id={`row-${r.id}`}
                  draggable={!by.auto}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/x-alpha-row', `${r.id}\n${choice}`)
                    e.dataTransfer.effectAllowed = 'move'
                    lift(e.currentTarget)
                  }}
                  onDragEnd={(e) => {
                    settle(e.currentTarget)
                    setOver(null)
                    stop()
                  }}
                  // the whole card answers a right-click with its row's menu
                  onContextMenu={(e) => onMenu?.(e, r.id)}
                  {...(by.auto ? {} : { 'data-tip': `Drag to another ${by.name.toLowerCase()}` })}
                  className={cn(
                    'flex flex-col gap-1 rounded-lg border border-line bg-surface px-3 py-2 text-base lift rise-in',
                    !by.auto && 'cursor-grab active:cursor-grabbing',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onOpen(r.id)}
                    className="cursor-pointer self-start text-left text-ink hover:underline"
                  >
                    {name ? show(name, r.values[name.slug]) || 'Untitled' : 'Untitled'}
                  </button>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {cardFields(r).map((f) => {
                      const v = show(f, r.values[f.slug], data.names)
                      if (!v) return null
                      // a choice as its own pill; a date, a person or a number as it reads
                      return f.kind === 'choice' && !f.many ? (
                        <Choice key={f.id} of={f} value={String(r.values[f.slug])} />
                      ) : (
                        <span key={f.id} className="text-sm text-ink-2" data-tip={f.name}>
                          {f.kind === 'summary' || f.kind === 'number' ? `${f.name}: ${v}` : v}
                        </span>
                      )
                    })}
                  </div>
                  <SaidOn said={data.discussion?.[r.id]} />
                  {!by.auto && (
                    <ChoiceSelect
                      of={by}
                      className="mt-1 h-6.5 text-sm"
                      value={choice}
                      disabled={busy && on === r.id}
                      aria-label={`Move to another ${by.name.toLowerCase()}`}
                      onChange={(e) => move(r.id, e.target.value)}
                      adds={{
                        what: 'choice',
                        send: (w) => askForNew({ table: data.name, field: by.name }, w),
                      }}
                    >
                      {choice === '' && <option value="">Move to</option>}
                      {by.choices.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </ChoiceSelect>
                  )}
                  {on === r.id && <Refusal words={problem} />}
                </div>
              ))}
            </div>
          )
        })}
        {away.length > 0 && (
          <div className="flex w-52 shrink-0 flex-col gap-1 p-1">
            <span className="flex h-6 items-center px-1 text-ink-3 text-sm">Hidden</span>
            {away.map((c) => (
              <button
                key={c}
                type="button"
                data-tip={`Show ${c}`}
                onClick={() => onFold?.(away.filter((x) => x !== c))}
                className="group/away flex h-7.5 items-center gap-1.5 rounded-md px-1 text-left text-sm hover:bg-hover"
              >
                <Choice of={by} value={c} />
                <span className="text-ink-3 tabular-nums">{inColumn(c).length}</span>
                <Eye
                  aria-hidden
                  className="mr-1 ml-auto size-3.5 text-ink-3 group-hover/away:text-ink"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
