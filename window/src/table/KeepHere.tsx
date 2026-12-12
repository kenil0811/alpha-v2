// A table a connection could fill and nothing does (the Calendar, Network's people; Kenil, 12 Dec):
// over its empty rows, one button that starts keeping it here. Nothing is copied until someone asks
// (docs/rules.md, D22), and this is the asking where the rows would be. With rows in it, or nothing
// to fill it, it is the table alone.
import type { SyncView } from '@alpha/core/api'
import { type ReactNode, useState } from 'react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Busy } from '../ui/busy.tsx'
import { Button } from '../ui/button.tsx'
import { useLoad } from '../ui/failed.tsx'

export function KeepHere({
  from,
  empty,
  version,
  children,
}: {
  from: string // the core's address for what could fill it
  empty: boolean
  version: number
  children: ReactNode
}) {
  const { data, retry } = useLoad<SyncView[]>(empty ? from : null, version)
  const { busy, problem, act } = useAct(retry)
  const [started, setStarted] = useState<string | null>(null)
  const off = empty ? (data ?? []).filter((s) => !s.on) : []
  // two apps with a calendar each are named, one alone is only "my calendar"
  const words = (s: SyncView) => {
    const name = /^[A-Z][a-z]+$/.test(s.name) ? s.name.toLowerCase() : s.name
    return off.some((o) => o.id !== s.id && o.name === s.name) ? `${s.app} ${name}` : name
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      {empty && (started || off.length > 0 || problem) && (
        <div className="flex flex-wrap items-center gap-2 border-hair border-b px-4 py-2">
          {started ? (
            <Busy className="text-ink-2 text-md">{`Copying your ${started} here`}</Busy>
          ) : (
            off.map((s) => (
              <Button
                key={s.id}
                size="sm"
                busy={busy}
                onClick={() =>
                  void act(() =>
                    api.post('/api/syncs', { connection: s.connection, keeps: s.keeps, on: true }),
                  ).then((ok) => ok && setStarted(words(s)))
                }
              >
                Keep my {words(s)} here
              </Button>
            ))
          )}
          <Refusal words={problem} />
        </div>
      )}
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}
