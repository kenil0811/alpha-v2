// The side panel: detail on the right, 320px, pushing the content rather than covering it. Given
// `width`, it is the person's to size: its left edge drags it wider (up to two thirds of the
// window) or, dragged all the way in, closes it, Expand makes it half the window and back, and Open page opens it as a screen.
// A click outside it closes it (S11, Kenil 30 Nov), unless the click does something of its own (a
// link, a button, a row, a field: another row opens in its place) or lands on what floats over the
// window (a menu, a pop-up, a notice); the assistant stays open until it is closed (A5).
import { Maximize2, Minimize2, SquareArrowOutUpRight, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button, IconButton } from './button.tsx'
import { cn } from './cn.ts'
import { Edge, SIDE_MIN } from './edge.tsx'

const NARROW = 320 // its usual width; it narrows to SIDE_MIN
// what floats over the window, and what a click does something with: neither closes the panel
const FLOATS = 'dialog, [data-popover], [role="status"], [role="menu"], [role="listbox"]'
const ACTS =
  'a[href], button, input, textarea, select, label, summary, [role="row"], [role="gridcell"], [role="button"], [role="menuitem"], [data-href], [contenteditable="true"]'

export function SidePanel({
  title,
  onClose,
  children,
  width,
  onWidth,
  full,
  head,
  keep,
  stays = false,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  width?: number | null // the person's width; none is the usual 320px
  onWidth?: (w: number | null) => void // the width they left it at
  full?: string | undefined // where Open page goes: a large button across the panel's foot
  head?: ReactNode // a header of its own, in place of the title and its buttons
  keep?: number // the room it always leaves the rest of the window (the rail and the screen)
  stays?: boolean // a click outside leaves it open: the assistant (A5)
}) {
  const own = useRef<HTMLElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (stays) return
    const click = (e: MouseEvent) => {
      const t = e.target as Element | null
      if (e.button !== 0 || !t?.isConnected || own.current?.contains(t)) return
      if (t.closest(FLOATS) || t.closest(ACTS)) return
      close.current()
    }
    document.addEventListener('click', click)
    return () => document.removeEventListener('click', click)
  }, [stays])
  const sizable = onWidth !== undefined
  const [room, setRoom] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setRoom(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  // up to two thirds of the window, and never so wide the screen beside it is squeezed
  const widest = Math.max(
    SIDE_MIN,
    Math.min(Math.floor((room * 2) / 3), keep ? room - keep : Number.POSITIVE_INFINITY),
  )
  const clamp = (w: number) => Math.round(Math.min(widest, Math.max(SIDE_MIN, w)))
  const [dragged, setDragged] = useState<number | null>(null)
  const shown = clamp(dragged ?? width ?? NARROW)
  const half = clamp(room / 2)
  const wide = shown >= half - 8

  return (
    <aside
      ref={own}
      style={sizable ? { width: shown } : undefined}
      className={cn(
        // a firmer edge and a soft shadow, so it reads as lying over the page
        'relative z-(--z-raised) flex min-h-0 shrink-0 flex-col border-edge border-l bg-surface shadow-(--elev-side)',
        !sizable && 'w-80',
      )}
    >
      {sizable && (
        <Edge
          side="left"
          width={shown}
          max={widest}
          onDrag={setDragged}
          onDone={(w) => onWidth?.(w === NARROW ? null : w)}
          onFold={onClose}
        />
      )}
      {head ?? (
        <div className="flex h-11.5 shrink-0 items-center gap-0.5 border-hair border-b pr-2 pl-4.5 font-semibold text-ink text-md">
          <span className="flex-1 truncate">{title}</span>
          {sizable && (
            <IconButton
              label={wide ? 'Make it narrow' : 'Expand to half the window'}
              onClick={() => onWidth?.(wide ? null : half)}
            >
              {wide ? <Minimize2 className="size-3.75" /> : <Maximize2 className="size-3.75" />}
            </IconButton>
          )}
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
      {full && (
        <div className="shrink-0 border-hair border-t p-2.5">
          <Button
            variant="soft"
            className="w-full"
            onClick={() => {
              window.location.hash = full
            }}
          >
            <SquareArrowOutUpRight className="size-3.75" />
            Open page
          </Button>
        </div>
      )}
    </aside>
  )
}
