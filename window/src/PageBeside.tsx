// The panel beside a page (a value's source, a made tab's value) and where the page is read when it
// opens or closes.
import { type ReactNode, type RefObject, useRef } from 'react'

// The panel sits in the page's own place, beside it, and stays in view while the page scrolls: a
// page drawn in a row's tab grows as tall as it is, so the panel would otherwise sit at its top,
// out of sight (Kenil, 1 Dec).
export function Beside({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-0 flex h-[calc(100dvh-3rem)] max-h-full shrink-0 self-start">
      {children}
    </div>
  )
}

// The box that scrolls a page: its own, or the row page's around a tab.
function scrollerOf(node: HTMLElement | null): HTMLElement | null {
  for (let n = node?.parentElement ?? null; n; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY
    if ((y === 'auto' || y === 'scroll') && n.scrollHeight > n.clientHeight) return n
  }
  return null
}

// Where the page was read when a panel opened or closed beside it (hold): the page reflows to its
// new width, and once it says its new height (held) the same place of it is put back in view, so
// the value just clicked stays where it was.
export function useHold(frame: RefObject<HTMLIFrameElement | null>) {
  const kept = useRef<{ scroller: HTMLElement; top: number; share: number } | null>(null)
  const hold = () => {
    const f = frame.current
    const scroller = scrollerOf(f)
    if (!f || !scroller) return
    const top =
      f.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
    kept.current = {
      scroller,
      top,
      share: (scroller.scrollTop - top) / Math.max(1, f.offsetHeight),
    }
  }
  const held = (height: number) => {
    const k = kept.current
    if (!k) return
    kept.current = null
    if (k.share <= 0) return
    requestAnimationFrame(() => {
      k.scroller.scrollTop = k.top + k.share * height
    })
  }
  return { hold, held }
}
