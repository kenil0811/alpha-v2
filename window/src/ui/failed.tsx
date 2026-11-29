// A load that failed: said in its place as Failed, with the core's words when it gave some, and
// Retry; never shown as an empty place, which would say there is nothing (ui-rules T5). An empty
// place says nothing at all. Every part that loads says a failure with this, most through useLoad.
import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from '../api.ts'
import { Button } from './button.tsx'
import { cn } from './cn.ts'

export function Failed({
  words,
  onRetry,
  className,
}: {
  words?: string | null | undefined
  onRetry: () => void
  className?: string
}) {
  return (
    <p
      role="alert"
      className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-md', className)}
    >
      <span className="font-medium text-bad">Failed</span>
      {words && <span className="text-ink-2">{words}</span>}
      <Button size="sm" variant="ghost" onClick={onRetry}>
        <RefreshCw className="size-3.5" />
        Retry
      </Button>
    </p>
  )
}

export interface Load<T> {
  data: T | undefined // undefined until the first answer
  failed: string | null // the words of the last load that failed, until one comes back
  retry: () => void // loads it again: Retry, or after a change
  set: (data: T) => void // what a change sent back, kept without asking again
}

// What the core holds at url, loaded again as version changes or Retry is pressed; no url, no
// load (a page not open yet). A load that fails keeps what came before and says it failed.
export function useLoad<T>(url: string | null, version?: unknown): Load<T> {
  const [data, setData] = useState<T | undefined>(undefined)
  const [failed, setFailed] = useState<string | null>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    void version
    void tries
    if (!url) return
    let live = true
    api.get<T>(url).then(
      (d) => {
        if (!live) return
        setData(d)
        setFailed(null)
      },
      (e) => live && setFailed(wordsOf(e)),
    )
    return () => {
      live = false
    }
  }, [url, version, tries])
  return { data, failed, retry: () => setTries((t) => t + 1), set: setData }
}

// For a part with its own way of loading: ok(set) keeps what came and clears the failure, fail
// keeps the failure's words, for Failed to say.
export function useFailed(): {
  failed: string | null
  ok: <T>(set: (data: T) => void) => (data: T) => void
  fail: (err: unknown) => void
} {
  const [failed, setFailed] = useState<string | null>(null)
  const ok = useCallback(
    <T,>(set: (data: T) => void) =>
      (data: T) => {
        set(data)
        setFailed(null)
      },
    [],
  )
  const fail = useCallback((err: unknown) => setFailed(wordsOf(err)), [])
  return { failed, ok, fail }
}

// A page whose thing the core says is not there any more: said, with the way back to where it was
// listed (rules R8: the code says gone, not the words).
export function Gone({ what, back }: { what: string; back: { label: string; href: string } }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 p-6 text-ink-2 text-md">
      {what} is not there any more.
      <a href={back.href} className="font-medium text-accent hover:underline">
        Back to {back.label}
      </a>
    </p>
  )
}
