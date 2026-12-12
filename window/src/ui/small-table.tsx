// A small table inside a card (Setup's Tables, Settings › Workflows): its column names in light
// words above, a hairline over each row, no frame, ticks or foot of the grid. A cell's words are
// cut to its column, whole on the tip; a column with no name says nothing over it (a switch's).
import type { ReactNode } from 'react'
import { cn } from './cn.ts'
import { cutTip } from './cut-tip.ts'

export function SmallTable({
  head,
  children,
}: {
  // quiet: named for a reader only; end: its words at the right (a count)
  head: { name: string; className?: string; quiet?: boolean; end?: boolean }[]
  children: ReactNode
}) {
  return (
    <table className="w-full border-collapse text-md">
      <thead>
        <tr>
          {head.map((h) => (
            <th
              key={h.name}
              scope="col"
              className={cn(
                'truncate pr-3 pb-1.5 font-normal text-ink-3 text-sm last:pr-0',
                h.end ? 'text-right' : 'text-left',
                h.className,
              )}
            >
              {h.quiet ? <span className="sr-only">{h.name}</span> : h.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

export function SmallRow({ children }: { children: ReactNode }) {
  return <tr className="group/row border-hair border-t">{children}</tr>
}

export function SmallCell({
  children,
  tip,
  end = false,
  className,
}: {
  children?: ReactNode
  tip?: string | null | undefined // the whole words, shown while they are cut
  end?: boolean // at the right, as its column's name
  className?: string | undefined
}) {
  return (
    <td className={cn('max-w-0 py-1.5 pr-3 last:pr-0', className)}>
      <div
        className={cn('flex min-w-0 items-center gap-2', end && 'justify-end')}
        {...(tip ? cutTip(tip) : {})}
      >
        {children}
      </div>
    </td>
  )
}
