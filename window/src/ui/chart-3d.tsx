// 3D columns (L55): the numbers of stacked columns, each part standing in its own row on one floor,
// so none sits on another. Drawn as SVG with no perspective, a column at the back as tall as the same
// value at the front; the rows by their totals, the largest at the back, so none hides another; the
// value scale on the two walls at the back. It turns by a drag or Shift and the arrows, a quarter
// turn either way at most and tipped between nearly level and about halfway down, never upside down
// or round the back; Reset view puts it back, and the turn is not kept. A column's tip is its flat
// look's (G6) and its click is too; the arrows move between columns and Enter picks one.
import { RotateCcw } from 'lucide-react'
import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react'
import { Button } from './button.tsx'
import { type Column, fill, type Part, type Source, valueTip } from './chart.tsx'

export const TURN = { yaw: -32, pitch: 24 } // degrees, as it first stands
const YAW = [-75, 75] as const
const PITCH = [8, 52] as const
const ROOM = { w: 720, h: 380 } // until the card's width is known, in px
const FOOT = 0.6 // a column's share of its cell's narrower side
const FLOOR = 6 // the floor's width, whatever the columns; its depth grows with the parts
const TALL = 3 // the scale's height

export interface Turn {
  yaw: number
  pitch: number
}
const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.max(lo, Math.min(hi, v))
export const turned = (t: Turn, dyaw: number, dpitch: number): Turn => ({
  yaw: clamp(t.yaw + dyaw, YAW),
  pitch: clamp(t.pitch + dpitch, PITCH),
})

// Round steps up the value scale: 1, 2 or 5 of a power of ten, five or so of them.
export function steps(top: number): number[] {
  if (!(top > 0)) return [0, 1]
  const raw = top / 5
  const ten = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 5, 10].find((m) => m * ten >= raw) ?? 10) * ten
  const out: number[] = []
  for (let v = 0; v < top + step * 0.999; v += step) out.push(Number(v.toPrecision(12)))
  return out
}

export interface Box {
  col: number // its column, in time
  part: number // its part, in colour order
  value: number
  faces: { points: string; shade: 'side' | 'front' | 'top' }[]
  top: { x: number; y: number } // the middle of its top, where its tip points
}
export interface Scene {
  boxes: Box[] // the farthest first
  walls: string[]
  grid: [number, number, number, number][]
  ticks: { x: number; y: number; value: number; end: boolean }[]
  times: { x: number; y: number; at: string }[]
  rows: { x: number; y: number; part: number; end: boolean }[]
}

// Where everything falls, seen from a turn. A part's row: its place by total, the largest at the
// back. The scale (units a world unit) is set by the floor alone, so turning never zooms.
export function scene(
  columns: Column[],
  parts: number,
  turn: Turn,
  room: { w: number; h: number } = ROOM,
): Scene {
  const { w: W, h: H } = room
  const n = Math.max(1, columns.length)
  const m = Math.max(1, parts)
  const totals = Array.from({ length: m }, (_, p) =>
    columns.reduce((a, c) => a + (c.values[p] ?? 0), 0),
  )
  const order = totals.map((t, p) => ({ t, p })).sort((a, b) => a.t - b.t || b.p - a.p)
  const rowOf = new Map(order.map((o, i) => [o.p, i])) // 0 at the front
  const ticks = steps(Math.max(0, ...columns.flatMap((c) => c.values)))
  const most = ticks.at(-1) ?? 1
  // a cell's size across and back: the floor keeps its width however many columns it holds
  const deep = Math.max(2, Math.min(4.4, m * 1.1))
  const [kx, kz] = [FLOOR / n, deep / m]
  const foot = FOOT * Math.min(kx, kz)
  const [hx, hz] = [foot / kx / 2, foot / kz / 2] // half a column, in cells
  const diag = Math.hypot(FLOOR, deep)
  const tall = TALL
  const s = Math.min((W - 170) / diag, (H - 50) / (tall * 0.62 + diag * 0.8))
  const a = (turn.yaw * Math.PI) / 180
  const b = (turn.pitch * Math.PI) / 180
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]
  const raw = (x: number, y: number, z: number) => {
    const X = (x - n / 2) * kx
    const Z = (z - m / 2) * kz
    const xr = X * ca - Z * sa
    const zr = X * sa + Z * ca
    return { x: xr * s, y: -(y * cb + zr * sb) * s, d: zr * cb - y * sb }
  }
  // the box the scene fills, centred
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const x of [0, n])
    for (const y of [0, tall])
      for (const z of [0, m]) {
        const r = raw(x, y, z)
        x0 = Math.min(x0, r.x)
        x1 = Math.max(x1, r.x)
        y0 = Math.min(y0, r.y)
        y1 = Math.max(y1, r.y)
      }
  const ox = W / 2 - (x0 + x1) / 2
  const oy = H / 2 - (y0 + y1) / 2 - 8
  const at = (x: number, y: number, z: number) => {
    const r = raw(x, y, z)
    return { x: r.x + ox, y: r.y + oy, d: r.d }
  }
  const poly = (pts: [number, number, number][]) =>
    pts
      .map(([x, y, z]) => {
        const p = at(x, y, z)
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
      })
      .join(' ')
  const h = (v: number) => (v / most) * tall
  const back = turn.yaw <= 0 ? 0 : n // the end wall farther away
  const near = turn.yaw <= 0 ? n : 0
  const walls = [
    poly([
      [0, 0, 0],
      [n, 0, 0],
      [n, 0, m],
      [0, 0, m],
    ]),
    poly([
      [0, 0, m],
      [n, 0, m],
      [n, tall, m],
      [0, tall, m],
    ]),
    poly([
      [back, 0, 0],
      [back, 0, m],
      [back, tall, m],
      [back, tall, 0],
    ]),
  ]
  const grid: Scene['grid'] = []
  for (const v of ticks.slice(1)) {
    for (const [p, q] of [
      [at(0, h(v), m), at(n, h(v), m)],
      [at(back, h(v), 0), at(back, h(v), m)],
    ] as const)
      grid.push([p.x, p.y, q.x, q.y])
  }
  const out = (turn.yaw <= 0 ? -0.3 : 0.3) / kx
  const boxes: (Box & { d: number })[] = []
  columns.forEach((c, i) => {
    for (let p = 0; p < m; p++) {
      const v = c.values[p] ?? 0
      if (v <= 0) continue // nothing stands where there is nothing
      const z = rowOf.get(p) ?? 0
      const [X0, X1] = [i + 0.5 - hx, i + 0.5 + hx]
      const [Z0, Z1] = [z + 0.5 - hz, z + 0.5 + hz]
      const y = h(Math.max(0, v))
      const side = turn.yaw <= 0 ? X1 : X0
      const t = at(i + 0.5, y, z + 0.5)
      boxes.push({
        col: i,
        part: p,
        value: v,
        d: at(i + 0.5, 0, z + 0.5).d,
        top: { x: t.x, y: t.y },
        faces: [
          {
            shade: 'side',
            points: poly([
              [side, 0, Z0],
              [side, 0, Z1],
              [side, y, Z1],
              [side, y, Z0],
            ]),
          },
          {
            shade: 'front',
            points: poly([
              [X0, 0, Z0],
              [X1, 0, Z0],
              [X1, y, Z0],
              [X0, y, Z0],
            ]),
          },
          {
            shade: 'top',
            points: poly([
              [X0, y, Z0],
              [X1, y, Z0],
              [X1, y, Z1],
              [X0, y, Z1],
            ]),
          },
        ],
      })
    }
  })
  boxes.sort((p, q) => q.d - p.d)
  // a time's words under its column: every one when they fit, else the first, middle and last
  const every = n <= 12 ? 1 : Math.ceil(n / 3)
  const times = columns.flatMap((c, i) =>
    i % every === 0 || i === n - 1 ? [{ ...at(i + 0.5, 0, -0.4 / kz), at: c.at }] : [],
  )
  return {
    boxes: boxes.map(({ d: _, ...box }) => box),
    walls,
    grid,
    ticks: ticks.map((v) => ({ ...at(back + out, h(v), 0), value: v, end: turn.yaw <= 0 })),
    times,
    rows: Array.from({ length: m }, (_, p) => ({
      ...at(near - out, 0, (rowOf.get(p) ?? 0) + 0.5),
      part: p,
      end: turn.yaw > 0,
    })),
  }
}

const SHADE = {
  front: (c: string) => c,
  top: (c: string) => `color-mix(in oklab, ${c} 78%, white)`,
  side: (c: string) => `color-mix(in oklab, ${c} 72%, black)`,
}

export function Columns3D({
  columns,
  parts,
  fmt,
  source,
  onPick,
  pickTip,
}: {
  columns: Column[]
  parts: Part[] // in colour order, each a row
  fmt: (n: number) => string
  source?: Source | undefined
  onPick?: ((column: number, part: number) => void) | undefined
  pickTip?: string | undefined
}) {
  const [turn, setTurn] = useState<Turn>(TURN)
  const [focus, setFocus] = useState<{ col: number; part: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const hold = useRef<{ x: number; y: number; turn: Turn; moved: boolean; box: string | null }>(
    null,
  )
  // drawn at the card's own width, so its words keep their size
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(ROOM.w)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(Math.max(320, Math.round(el.getBoundingClientRect().width)))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const room = { w: width, h: Math.round(Math.max(260, Math.min(400, width * 0.52))) }
  const sc = scene(columns, parts.length, turn, room)
  const word = (col: number, part: number) => {
    const v = columns[col]?.values[part] ?? 0
    return `${parts[part]?.label ?? ''}, ${columns[col]?.at ?? ''}: ${fmt(v)}`
  }
  const boxAt = (e: PointerEvent) =>
    (e.target as Element).closest('[data-box]')?.getAttribute('data-box') ?? null
  const pick = (key: string | null) => {
    if (!key || !onPick) return
    const [col, part] = key.split(':').map(Number)
    onPick(col ?? 0, part ?? 0)
  }
  const isTurned = turn.yaw !== TURN.yaw || turn.pitch !== TURN.pitch
  return (
    <div ref={box} className="relative">
      {isTurned && (
        <Button
          size="sm"
          variant="ghost"
          className="absolute top-0 right-0 z-1"
          onClick={() => setTurn(TURN)}
        >
          <RotateCcw className="size-3.5" />
          Reset view
        </Button>
      )}
      <svg
        width={room.w}
        height={room.h}
        viewBox={`0 0 ${room.w} ${room.h}`}
        className={`block max-w-full touch-none select-none overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-accent-line ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        role="application"
        aria-roledescription="3D columns"
        aria-label="Drag to turn it; the arrow keys move between columns"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: an application takes its own keys
        tabIndex={0}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          hold.current = { x: e.clientX, y: e.clientY, turn, moved: false, box: boxAt(e) }
        }}
        onPointerMove={(e) => {
          const g = hold.current
          if (!g) return
          const [dx, dy] = [e.clientX - g.x, e.clientY - g.y]
          if (!g.moved && Math.abs(dx) + Math.abs(dy) < 4) return
          g.moved = true
          setDragging(true)
          setTurn(turned(g.turn, dx * 0.45, dy * 0.3))
        }}
        onPointerUp={() => {
          const g = hold.current
          hold.current = null
          setDragging(false)
          if (g && !g.moved) pick(g.box)
        }}
        onPointerCancel={() => {
          hold.current = null
          setDragging(false)
        }}
        onBlur={() => setFocus(null)}
        onKeyDown={(e) => {
          if (e.key.startsWith('Arrow') && e.shiftKey) {
            e.preventDefault()
            const yaw = e.key === 'ArrowLeft' ? -8 : e.key === 'ArrowRight' ? 8 : 0
            const pitch = e.key === 'ArrowUp' ? 6 : e.key === 'ArrowDown' ? -6 : 0
            setTurn((t) => turned(t, yaw, pitch))
            return
          }
          // Up goes back a row: towards the larger totals
          const rows = [...sc.rows].sort((p, q) => q.y - p.y).map((r) => r.part) // front first
          const f = focus ?? { col: 0, part: rows[0] ?? 0 }
          const step = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, 1],
            ArrowDown: [0, -1],
          }[e.key]
          if (step) {
            e.preventDefault()
            if (!focus) return setFocus(f)
            const row = Math.max(
              0,
              Math.min(rows.length - 1, rows.indexOf(f.part) + (step[1] ?? 0)),
            )
            setFocus({
              col: Math.max(0, Math.min(columns.length - 1, f.col + (step[0] ?? 0))),
              part: rows[row] ?? f.part,
            })
          } else if (e.key === 'Enter' && focus && onPick) onPick(focus.col, focus.part)
          else if (e.key === 'Escape') setFocus(null)
        }}
      >
        {sc.walls.map((points, i) => (
          <polygon
            key={i}
            points={points}
            fill={`color-mix(in oklab, var(--ink) ${i === 0 ? 6 : 3}%, transparent)`}
            stroke="var(--hair)"
          />
        ))}
        {sc.grid.map(([a, b, c, d], i) => (
          <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="var(--line)" strokeWidth="0.75" />
        ))}
        {sc.ticks.map((t) => (
          <text
            key={t.value}
            x={t.x}
            y={t.y + 4}
            textAnchor={t.end ? 'end' : 'start'}
            className="fill-ink-3 tabular-nums"
            fontSize={12}
          >
            {fmt(t.value)}
          </text>
        ))}
        {sc.boxes.map((box) => {
          const lit = focus?.col === box.col && focus.part === box.part
          const c = fill(box.part)
          return (
            <g
              key={`${box.col}:${box.part}`}
              data-box={`${box.col}:${box.part}`}
              data-tip={
                dragging
                  ? undefined
                  : valueTip(word(box.col, box.part), source, onPick ? pickTip : undefined)
              }
              className={onPick ? 'cursor-pointer' : undefined}
            >
              {box.faces.map((f) => {
                const shade = SHADE[f.shade](c)
                return (
                  <polygon
                    key={f.shade}
                    points={f.points}
                    fill={shade}
                    stroke={lit ? 'var(--accent)' : shade}
                    strokeWidth={lit ? 1.5 : 0.6}
                    strokeLinejoin="round"
                  />
                )
              })}
            </g>
          )
        })}
        {sc.times.map((t) => (
          <text
            key={t.at}
            x={t.x}
            y={t.y + 12}
            textAnchor="middle"
            className="fill-ink-3 tabular-nums"
            fontSize={12}
          >
            {t.at}
          </text>
        ))}
        {sc.rows.map((r) => (
          <text
            key={r.part}
            x={r.x}
            y={r.y + 4}
            textAnchor={r.end ? 'end' : 'start'}
            className="fill-ink-2"
            fontSize={12}
          >
            {parts[r.part]?.label}
          </text>
        ))}
      </svg>
      <p aria-live="polite" className="sr-only">
        {focus ? word(focus.col, focus.part) : ''}
      </p>
    </div>
  )
}
