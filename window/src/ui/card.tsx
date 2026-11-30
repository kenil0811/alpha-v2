// The one card (L31): the frame, a head that names what it is with its marks at the right, then
// its body in fixed places: what it says (and its ⓘ), what Alpha recommends and why, where it
// comes from, what it rests on, what can't be undone, its own parts (the detail, its choices, its answers), the box the chat icon
// opens, and a refusal. Waiting cards, Home's cards and a module page's cards (kit.css) all wear
// it; in a list a waiting card has a way to its own page, where it shows whole.
import { ArrowUpRight, TriangleAlert } from 'lucide-react'
import { createContext, type ReactNode, useContext } from 'react'
import { answerWords } from '../vocabulary.ts'
import { Refusal } from './act.tsx'
import { cn } from './cn.ts'
import { FRAME } from './frame.tsx'
import { Info } from './info.tsx'
import { Label } from './pill.tsx'
import { StateDot } from './state-card.tsx'

// Where a card shows: in a list, with the address of its own page; or on that page, whole. Bare:
// inside a card of its own (Home's Needs you), its body with ↗ to its own page at its top right
// (R9), and the page numbers under it.
export const CardPlace = createContext<{
  open: string | null
  whole: boolean
  bare?: boolean
  pager?: ReactNode
}>({ open: null, whole: false })

// The head every card wears: its name, a line under it when there is one, and its marks at the
// right (a count, a state, an act, ↗), over a hairline.
export function CardHead({
  label,
  sub,
  marks,
}: {
  label: string
  sub?: string | undefined
  marks?: ReactNode
}) {
  return (
    <div className="flex min-h-10 items-center gap-2 border-hair border-b px-4 py-2">
      <span className="flex min-w-0 flex-col">
        <Label className="text-ink-2">{label}</Label>
        {sub && <span className="text-ink-3 text-xs">{sub}</span>}
      </span>
      {marks && <span className="ml-auto flex shrink-0 items-center gap-2">{marks}</span>}
    </div>
  )
}

export function Card({
  label,
  waits,
  title,
  help,
  recommends,
  sub,
  restsOn = [],
  cannotUndo,
  chat,
  problem,
  children,
}: {
  label: string
  waits?: string
  title?: ReactNode // what it says
  help?: string | null | undefined // its ⓘ beside what it says (R10)
  recommends?: { answer: string; why: string } | null | undefined // its asker's view (R9)
  sub?: ReactNode // where it comes from, under what it says
  restsOn?: string[] | undefined // what it rests on, in words
  cannotUndo?: string | null | undefined
  chat?: ReactNode // the box the chat icon opens, in the card (L20)
  problem?: string | null | undefined
  children?: ReactNode // its own parts: the detail, its choices, its answers
}) {
  const { open, bare, pager } = useContext(CardPlace)
  const body = (
    <>
      {title && (
        <div className="flex items-start gap-2 font-medium text-ink text-lg">
          <span className="min-w-0">{title}</span>
          {help && <Info help={help} />}
        </div>
      )}
      {recommends && (
        <div className="text-ink-2 text-md">
          <span className="font-medium text-accent">
            Alpha recommends {answerWords(recommends.answer)}
          </span>
          {recommends.why && `: ${recommends.why}`}
        </div>
      )}
      {sub && <div className="text-ink-3 text-sm">{sub}</div>}
      {restsOn.length > 0 && (
        <div className="text-ink-3 text-sm">Based on {restsOn.join(' and ')}</div>
      )}
      {cannotUndo && (
        <div className="flex items-center gap-1.5 text-sm text-warn">
          <TriangleAlert className="size-3.5 shrink-0" />
          {cannotUndo}
        </div>
      )}
      {children}
      {chat}
      <Refusal words={problem ?? null} />
    </>
  )
  if (bare)
    return (
      <div className={cn('relative flex flex-col gap-3', open && 'pr-7')}>
        {open && <OwnPage href={open} className="absolute top-0 right-0" />}
        {body}
        {pager}
      </div>
    )
  return (
    <div className={`${FRAME} overflow-hidden shadow-pop`}>
      <CardHead
        label={label}
        marks={
          (waits || open) && (
            <>
              {waits && <StateDot state="warn" says={waits} />}
              {open && <OwnPage href={open} />}
            </>
          )
        }
      />
      <div className="flex flex-col gap-3 p-4">{body}</div>
    </div>
  )
}

// ↗ to a card's own page, where it shows whole.
function OwnPage({ href, className }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      aria-label="Open on its own page"
      data-tip="Open on its own page"
      className={cn(
        'grid size-6 place-items-center rounded-sm text-ink-3 hover:bg-hover hover:text-ink',
        className,
      )}
    >
      <ArrowUpRight className="size-3.5" />
    </a>
  )
}

// A card's row of buttons at its right, the main act (written first) at the right edge: every
// card's buttons sit the same way.
export function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-row-reverse flex-wrap items-center gap-2">{children}</div>
}
