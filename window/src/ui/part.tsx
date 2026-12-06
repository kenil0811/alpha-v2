// A part of a page (ui-rules R1): one card, its head its title in serif with an ⓘ where that needs
// saying and a button on the title's line where the part adds something, then what it holds. A list
// or a table inside a card has no frame of its own, so a card never sits inside a card. A card that
// runs past half the window stops there, with Show all; what the person opens shows whole: inside
// a card (a workflow's steps on Setup), with Show less, and the cards of a page they opened beside
// another (a step's panel, AllWhole).
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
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

// What opens something inside a card asks for the card whole, so what was opened is never cut.
const Whole = createContext<() => void>(() => undefined)
export const useShowWhole = () => useContext(Whole)

// The cards of a page opened beside another, which the person opened to read whole.
const Opened = createContext(false)
export function AllWhole({ children }: { children: ReactNode }) {
  return <Opened.Provider value={true}>{children}</Opened.Provider>
}

export function Part({
  title,
  about,
  action,
  className,
  children,
}: {
  title: string
  about?: string
  action?: ReactNode
  className?: string | undefined // its place in the page's grid
  children?: ReactNode
}) {
  const body = useRef<HTMLDivElement>(null)
  const [long, setLong] = useState(false)
  const opened = useContext(Opened)
  const [whole, setWhole] = useState(opened)
  const showWhole = useCallback(() => setWhole(true), [])
  // past half the window it stops, measured again as what it holds changes; what it holds never
  // shrinks to fit, so the cut does not change what is measured
  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    const measure = () => setLong(el.scrollHeight > window.innerHeight / 2)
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
          <Whole.Provider value={showWhole}>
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
            {long && !opened && (
              <div className="border-hair border-t px-2 py-1.5">
                <Button size="sm" variant="ghost" onClick={() => setWhole(!whole)}>
                  {whole ? 'Show less' : 'Show all'}
                </Button>
              </div>
            )}
          </Whole.Provider>
        </InCard.Provider>
      )}
    </section>
  )
}
