// A part of a page (ui-rules R1): one card, its head its title in serif with an ⓘ where that needs
// saying and a button on the title's line where the part adds something, then what it holds. A list
// or a table inside a card has no frame of its own, so a card never sits inside a card. A card that
// runs past half the window stops there, with Show all (Show less once open). A page opened beside
// another is read whole as one column, its parts between hairlines and none a card (Pane).
import { createContext, type ReactNode, useContext, useLayoutEffect, useRef, useState } from 'react'
import { Button } from './button.tsx'
import { cn } from './cn.ts'
import { FRAME } from './frame.tsx'
import { Info } from './info.tsx'

// a part's place on the page, for a link to it (a notice's Find it in Setup › Tables)
export const partId = (title: string) => `setup-${title.toLowerCase().replaceAll(' ', '-')}`

// Whether what draws here sits in a card's body: a list there draws its rows edge to edge, between
// hairlines, and an empty one says so in a line.
const InCard = createContext(false)
export const useInCard = () => useContext(InCard)

// Whether what draws here sits in a pane (Pane): its hairlines keep to the pane's margins, as the
// pane's own between its parts do, never running to its edge as in a card.
const InPane = createContext(false)
export const useInPane = () => useContext(InPane)

export function Part({
  title,
  about,
  action,
  className,
  whole: uncut = false,
  children,
}: {
  title: string
  whole?: boolean // never stopped at half the window: it reads from its first line to its last
  about?: string
  action?: ReactNode
  className?: string | undefined // its place in the page's grid
  children?: ReactNode
}) {
  const body = useRef<HTMLDivElement>(null)
  const [long, setLong] = useState(false)
  const [whole, setWhole] = useState(false)
  // past half the window it stops, measured again as what it holds changes; what it holds never
  // shrinks to fit, so the cut does not change what is measured
  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    const measure = () => setLong(!uncut && el.scrollHeight > window.innerHeight / 2)
    measure()
    const seen = new ResizeObserver(measure)
    for (const child of el.children) seen.observe(child)
    return () => seen.disconnect()
  })
  return (
    <section
      id={partId(title)}
      className={cn(FRAME, 'flex min-w-0 scroll-mt-4 flex-col', className)}
    >
      <div className="flex min-h-13 items-center gap-1.5 px-4 py-2.5">
        <h2 className="font-medium font-serif text-ink text-xl">{title}</h2>
        {about && <Info help={about} />}
        {action && <div className="ml-auto flex items-center gap-2">{action}</div>}
      </div>
      {children && (
        <InCard.Provider value={true}>
          <div
            ref={body}
            className={cn(
              // a list last in the card closes it: no room under its last row
              'flex flex-col gap-3 px-4 pb-4 empty:hidden [&:has(>[data-list]:last-child)]:pb-0 [&>*]:shrink-0',
              long &&
                !whole &&
                'max-h-[50dvh] overflow-hidden [mask-image:linear-gradient(to_bottom,black_80%,transparent)]',
            )}
          >
            {children}
          </div>
          {long && (
            <div className="border-hair border-t px-2 py-1.5">
              <Button size="sm" variant="ghost" onClick={() => setWhole(!whole)}>
                {whole ? 'Show less' : 'Show all'}
              </Button>
            </div>
          )}
        </InCard.Provider>
      )}
    </section>
  )
}

// A page opened beside another to be read whole (a step's panel, ui-rules M7; Kenil, 8 Dec: the
// panel is the card): one column, a line first where it needs one, then its parts between
// hairlines, none of them a card; a list or a group in it draws as it does in a card.
export function Pane({ lead, children }: { lead?: ReactNode; children: ReactNode }) {
  return (
    <InCard.Provider value={true}>
      <InPane.Provider value={true}>
        <div className="flex flex-col px-4 pb-4">
          {lead && <div className="pt-3 text-ink-3 text-sm">{lead}</div>}
          <div className="flex flex-col">{children}</div>
        </div>
      </InPane.Provider>
    </InCard.Provider>
  )
}

// One part of a pane: its title, light words at its right where they help (a count, when), then
// what it holds.
export function PaneSection({
  title,
  note,
  children,
}: {
  title?: string | undefined // none: its foot, an act alone
  note?: ReactNode | undefined
  children?: ReactNode | undefined
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-2 border-hair border-t py-3.5 first:border-t-0 last:pb-0"
    >
      {title && (
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="shrink-0 font-semibold text-base text-ink">{title}</h3>
          {note && <span className="ml-auto min-w-0 truncate text-ink-3 text-sm">{note}</span>}
        </div>
      )}
      {children}
    </section>
  )
}
