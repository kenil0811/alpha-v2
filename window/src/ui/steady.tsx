// The name of one of several in a row (a tab, a list's pill, a segment) that is set heavier when picked:
// it keeps the room of its heavier self always, so picking one never moves the names after it.
import { cn } from './cn.ts'

export function Steady({ children: words, className }: { children: string; className?: string }) {
  return (
    <span
      data-words={words}
      className={cn(
        'after:invisible after:block after:h-0 after:overflow-hidden after:font-medium after:content-[attr(data-words)]',
        className,
      )}
    >
      {words}
    </span>
  )
}
