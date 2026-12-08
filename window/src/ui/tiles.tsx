// Tiles (the workflows design; Kenil, 8 Dec: back to the design): things done in order, one tile
// each in a row, an arrow between, all one height (a workflow's steps on Setup and on its own page).
// A tile's top is its name and, in light words, what it uses; under a hairline, what it did. One
// that did nothing this time is quiet and says nothing. A click anywhere on a tile opens it (a
// step's panel beside the page); a link inside it, a count, opens what it counts instead. Many
// tiles scroll sideways, never squeezed past reading; few never stretch past a tile's width.
import { ArrowRight } from 'lucide-react'
import { Fragment, type MouseEvent, type ReactNode } from 'react'
import { openLink } from '../opened.ts'
import { cn } from './cn.ts'
import { FRAME } from './frame.tsx'

export function Tiles({ children }: { children: ReactNode[] }) {
  return (
    <div className="-mx-1 flex items-stretch overflow-x-auto px-1 pb-1">
      {children.map((tile, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: tiles keep their order
        <Fragment key={i}>
          {i > 0 && (
            <ArrowRight aria-hidden className="mx-1.5 size-4 shrink-0 self-center text-ink-3" />
          )}
          {tile}
        </Fragment>
      ))}
    </div>
  )
}

export function StepTile({
  name,
  uses,
  href,
  quiet = false,
  children,
}: {
  name?: ReactNode | undefined // none: a lone thing named by what holds it
  uses?: ReactNode | undefined // what it uses, in light words: "6 sources · 1 switched off"
  href: string // what a click on it opens
  quiet?: boolean | undefined // it did nothing this time: no words under it
  children?: ReactNode | undefined // what it did, a line each
}) {
  const open = (e: MouseEvent) => {
    if ((e.target as Element).closest('a, button')) return
    openLink(href, e)
  }
  const top = name !== undefined || uses !== undefined
  const link = cn('truncate text-left', quiet ? 'text-ink-3' : 'text-ink')
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: its name, or what it uses, is the link the keys reach
    // biome-ignore lint/a11y/noStaticElementInteractions: as above
    <div
      onClick={open}
      className={cn(
        FRAME,
        'flex min-w-44 max-w-72 flex-1 basis-0 cursor-pointer flex-col px-3 py-2.5 hover:border-ink-3',
      )}
    >
      {top ? (
        <div className="flex min-w-0 flex-col gap-0.5">
          {name !== undefined && (
            <a href={href} className={cn(link, 'font-medium text-base')}>
              {name}
            </a>
          )}
          {name === undefined ? (
            <a href={href} className="truncate text-left text-ink-3 text-sm">
              {uses}
            </a>
          ) : (
            // one line kept for it on every tile, so their hairlines meet
            <span className="truncate text-ink-3 text-sm">{uses ?? '\u00a0'}</span>
          )}
        </div>
      ) : (
        <a href={href} className="sr-only">
          Open
        </a>
      )}
      {!quiet && children && (
        <div
          className={cn(
            'flex flex-col gap-0.5 text-md text-ink',
            top && 'mt-2 border-hair border-t pt-2',
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}
