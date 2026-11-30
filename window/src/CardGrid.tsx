// Home's cards on a grid the person arranges like a canvas (O5, Kenil 30 Nov): 48 columns and rows
// of 8px. A card is dragged by its grip at its top and dropped anywhere on the grid, snapping to
// its columns and rows; it stays where it is put, gaps and all, and a card it lands on moves down
// out of its way. Its width is a sixth, a quarter, a third, a half or the whole row, dragged by its
// right edge; its height is what it holds. Places and widths are kept per person by the core; a
// card with no place of its own goes in the first free one. On a narrow page the cards stack, each
// taking the row. No card is ever a count on its own (O1).
import type { CardPlace, CardWidth } from '@alpha/core/api'
import { GripHorizontal } from 'lucide-react'
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { useLayout } from './layout.ts'
import { cn } from './ui/cn.ts'
import { FRAME } from './ui/frame.tsx'

const COLS = 48
const ROW = 8 // px a grid row
const WIDE = 768 // below this the cards stack
const WIDTHS: CardWidth[] = ['1/6', '1/4', '1/3', '1/2', '1'] // narrowest first
const span = (w: CardWidth) => COLS / Number(w.split('/')[1] ?? 1)

// The width nearest a share of the row (0 to 1).
export const nearestWidth = (share: number): CardWidth =>
  WIDTHS.reduce((best, w) =>
    Math.abs(span(w) / COLS - share) < Math.abs(span(best) / COLS - share) ? w : best,
  )

export interface GridCard {
  key: string // what the core keeps its width and place under
  width: CardWidth // its own, until the person drags it
  node: ReactNode
}

export interface Box {
  key: string
  x: number
  y: number
  w: number
  h: number
}

const meets = (a: Box, b: Omit<Box, 'key'>) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

// Every card's box: the one being moved first, where it is dropped; then each with a place of its
// own, moved down past any box it would land on; then the rest in the first free place, top to
// bottom and left to right.
export function arrange(
  cards: { key: string; w: number; h: number }[],
  places: Record<string, CardPlace>,
  first?: string,
): Box[] {
  const out: Box[] = []
  const clampX = (x: number, w: number) => Math.max(0, Math.min(COLS - w, x))
  const down = (b: Box) => {
    let y = b.y
    for (;;) {
      const hit = out.find((o) => meets(o, { ...b, y }))
      if (!hit) return { ...b, y }
      y = hit.y + hit.h
    }
  }
  const ordered = [
    ...cards.filter((c) => c.key === first),
    ...cards.filter((c) => c.key !== first && places[c.key]),
    ...cards.filter((c) => c.key !== first && !places[c.key]),
  ]
  for (const c of ordered) {
    const p = places[c.key]
    if (p) {
      out.push(down({ ...c, x: clampX(p.x, c.w), y: Math.max(0, p.y) }))
      continue
    }
    // the first free place: rows where a box ends, columns where one ends
    const ys = [0, ...out.map((o) => o.y + o.h)].sort((a, b) => a - b)
    const xs = [0, ...out.map((o) => o.x + o.w)].filter((x) => x + c.w <= COLS)
    let at: Box | null = null
    for (const y of ys) {
      for (const x of [...new Set(xs)].sort((a, b) => a - b)) {
        const b = { ...c, x, y }
        if (!out.some((o) => meets(o, b))) {
          at = b
          break
        }
      }
      if (at) break
    }
    out.push(at ?? down({ ...c, x: 0, y: 0 }))
  }
  return out
}

export function CardGrid({ cards }: { cards: GridCard[] }) {
  const { layout, change } = useLayout()
  const grid = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  const [heights, setHeights] = useState<Record<string, number>>({})
  const [sizing, setSizing] = useState<{ key: string; width: CardWidth; left: number } | null>(null)
  // a card being moved: where it would land, and where the pointer took hold of it
  const [moving, setMoving] = useState<{ key: string; at: CardPlace; grab: CardPlace } | null>(null)

  // the grid's width, and each card's height in rows, as the page draws them: read before the first
  // paint, so the cards never show stacked first
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const width = el.getBoundingClientRect().width
    setRoom((r) => (r === width ? r : width))
    const watch = new ResizeObserver(() => {
      setRoom(el.getBoundingClientRect().width)
      const next: Record<string, number> = {}
      for (const c of el.querySelectorAll<HTMLElement>('[data-card]'))
        next[c.dataset.card ?? ''] = Math.ceil(
          (c.firstElementChild?.getBoundingClientRect().height ?? 0) / ROW,
        )
      setHeights((h) => (JSON.stringify(h) === JSON.stringify(next) ? h : next))
    })
    watch.observe(el)
    for (const c of el.querySelectorAll<HTMLElement>('[data-card] > *')) watch.observe(c)
    return () => watch.disconnect()
  })

  const wide = room >= WIDE
  const widthOf = (c: GridCard): CardWidth => {
    if (sizing?.key === c.key) return sizing.width
    const kept = layout.cardWidth[c.key]
    return kept && WIDTHS.includes(kept) ? kept : c.width
  }
  const places = moving ? { ...layout.cardPlace, [moving.key]: moving.at } : layout.cardPlace
  // a gap of three rows under each card, so none touches the one below
  const boxes = arrange(
    cards.map((c) => ({ key: c.key, w: span(widthOf(c)), h: (heights[c.key] ?? 20) + 3 })),
    places,
    moving?.key,
  )
  const boxOf = new Map(boxes.map((b) => [b.key, b]))
  const col = room / COLS
  const hold = useRef<{ key: string; at: CardPlace; grab: CardPlace } | null>(null)
  // a card put down: every card's place as it now stands, what moved and what it pushed down
  const drop = (key: string, at: CardPlace) => {
    const landed = arrange(
      cards.map((x) => ({ key: x.key, w: span(widthOf(x)), h: boxOf.get(x.key)?.h ?? 20 })),
      { ...layout.cardPlace, [key]: at },
      key,
    )
    change({ cardPlace: Object.fromEntries(landed.map((m) => [m.key, { x: m.x, y: m.y }])) })
  }
  // the cell under the pointer, less where the card was taken hold of
  const cellAt = (e: { clientX: number; clientY: number }, grab: CardPlace, w: number) => {
    const r = grid.current?.getBoundingClientRect()
    if (!r || !col) return { x: 0, y: 0 }
    return {
      x: Math.max(0, Math.min(COLS - w, Math.round((e.clientX - r.left) / col - grab.x))),
      y: Math.max(0, Math.round((e.clientY - r.top) / ROW - grab.y)),
    }
  }

  return (
    <div
      ref={grid}
      className={cn('-mx-3 grid', wide ? 'grid-cols-48' : 'grid-cols-1 gap-y-6')}
      style={wide ? { gridAutoRows: `${ROW}px` } : undefined}
    >
      {cards.map((c) => {
        const b = boxOf.get(c.key)
        const w = widthOf(c)
        const keepWidth = (to: CardWidth) => change({ cardWidth: { [c.key]: to } })
        const widthAt = (x: number, left: number) =>
          nearestWidth((x - left) / (grid.current?.getBoundingClientRect().width || 1))
        return (
          <div
            key={c.key}
            data-card={c.key}
            style={
              wide && b
                ? { gridColumn: `${b.x + 1} / span ${b.w}`, gridRow: `${b.y + 1} / span ${b.h}` }
                : undefined
            }
            className="group/card relative min-w-0 px-3"
          >
            <div
              className={cn(FRAME, moving?.key === c.key && 'opacity-80 ring-2 ring-accent-line')}
            >
              {c.node}
            </div>
            {wide && b && (
              <button
                type="button"
                aria-label="Move (arrow keys)"
                data-tip="Drag to move"
                className="-translate-x-1/2 absolute top-0.5 left-1/2 hidden h-3.5 w-8 cursor-grab touch-none place-items-center rounded-sm text-ink-3 outline-none hover:bg-hover focus-visible:grid focus-visible:bg-accent-line active:cursor-grabbing group-hover/card:grid"
                onKeyDown={(e) => {
                  const step = {
                    ArrowLeft: [-6, 0],
                    ArrowRight: [6, 0],
                    ArrowUp: [0, -6],
                    ArrowDown: [0, 6],
                  }[e.key]
                  if (!step) return
                  e.preventDefault()
                  const at = {
                    x: Math.max(0, Math.min(COLS - b.w, b.x + (step[0] ?? 0))),
                    y: Math.max(0, b.y + (step[1] ?? 0)),
                  }
                  drop(c.key, at)
                }}
                onPointerDown={(e) => {
                  e.preventDefault()
                  const r = grid.current?.getBoundingClientRect()
                  if (!r || !col) return
                  // where on the card the pointer took hold, in columns and rows
                  const grab = {
                    x: (e.clientX - r.left) / col - b.x,
                    y: (e.clientY - r.top) / ROW - b.y,
                  }
                  // the window follows the pointer, wherever the card has moved to under it
                  hold.current = { key: c.key, at: { x: b.x, y: b.y }, grab }
                  setMoving(hold.current)
                  const move = (ev: PointerEvent) => {
                    const cur = hold.current
                    if (!cur) return
                    const at = cellAt(ev, cur.grab, b.w)
                    if (at.x === cur.at.x && at.y === cur.at.y) return
                    hold.current = { ...cur, at }
                    setMoving(hold.current)
                  }
                  const up = () => {
                    window.removeEventListener('pointermove', move)
                    window.removeEventListener('pointerup', up)
                    window.removeEventListener('pointercancel', up)
                    const cur = hold.current
                    hold.current = null
                    setMoving(null)
                    if (cur) drop(cur.key, cur.at)
                  }
                  window.addEventListener('pointermove', move)
                  window.addEventListener('pointerup', up)
                  window.addEventListener('pointercancel', up)
                }}
              >
                <GripHorizontal className="size-3.5" />
              </button>
            )}
            {wide && (
              <button
                type="button"
                aria-label="Width (← →)"
                data-tip="Drag to resize"
                className="absolute top-0 right-0 bottom-6 hidden w-2 cursor-col-resize rounded-full outline-none focus-visible:block focus-visible:bg-accent-line group-hover/card:block group-hover/card:bg-line-strong"
                onKeyDown={(e) => {
                  const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
                  const to = WIDTHS[WIDTHS.indexOf(w) + by]
                  if (!by || !to) return
                  e.preventDefault()
                  keepWidth(to)
                }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  const left = e.currentTarget.parentElement?.getBoundingClientRect().left ?? 0
                  setSizing({ key: c.key, width: widthAt(e.clientX, left), left })
                }}
                onPointerMove={(e) => {
                  if (sizing?.key === c.key)
                    setSizing({ ...sizing, width: widthAt(e.clientX, sizing.left) })
                }}
                onPointerUp={(e) => {
                  if (sizing?.key !== c.key) return
                  keepWidth(widthAt(e.clientX, sizing.left))
                  setSizing(null)
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
