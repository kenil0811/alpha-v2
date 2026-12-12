// ⋮: what else a row can do, Delete among it, so nothing that destroys sits on the screen as one
// click. It shows on the row's hover or the keyboard's focus (the row is a group/row); `shown`
// keeps it in sight where there is no row, like a record's title. A right-click anywhere on its row
// opens the same menu at the pointer (T6), unless the row has its own answer to one.
import { EllipsisVertical } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from './cn.ts'
import { Popover } from './popover.tsx'

// The row a ⋮ is on.
const ROW = '[class~="group/row"]'

// What shows only on its row's hover or the keyboard's focus inside it, as ⋮ does (a row's Run now).
export const ON_HOVER =
  'opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100'

export function More({
  label,
  shown,
  disabled,
  children,
}: {
  label: string
  shown?: boolean
  disabled?: boolean
  children: (close: () => void) => ReactNode // the menu's lines; each closes it first
}) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const close = () => setOpen(false)
  useEffect(() => {
    if (disabled) return
    // on the document, after the row's own handler, which takes it first by preventing it
    const right = (e: MouseEvent) => {
      const on = (e.target as Element | null)?.closest?.(ROW)
      if (e.defaultPrevented || !on || on !== anchor.current?.closest(ROW)) return
      if ((e.target as Element).closest('input, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      setPoint({ x: e.clientX, y: e.clientY })
      setOpen(true)
    }
    document.addEventListener('contextmenu', right)
    return () => document.removeEventListener('contextmenu', right)
  }, [disabled])
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip={label}
        disabled={disabled}
        onClick={() => {
          setPoint(null)
          setOpen((o) => !o)
        }}
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-sm text-ink-3 hover:bg-hover hover:text-ink focus-visible:opacity-100 disabled:opacity-50',
          // shown at once where nothing hovers (a touch screen)
          !shown && !open && 'opacity-0 group-hover/row:opacity-100 pointer-coarse:opacity-100',
        )}
      >
        <EllipsisVertical className="size-4" />
      </button>
      <Popover
        anchor={anchor}
        point={point}
        open={open}
        onClose={close}
        align={point ? 'start' : 'end'}
      >
        {children(close)}
      </Popover>
    </>
  )
}
