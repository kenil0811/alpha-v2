// Something connected, beside the page (ui-rules L29; Kenil, 12 Dec): how it stands and since when,
// with the one button it needs and its ⋮; what Alpha can reach there, a computer's switches and
// folders among it, what asks first there and what the person let go without asking; the modules
// that use it; and its access history, with the agent that did each.
import type { ConnectionAboutView } from '@alpha/core/api'
import { type ReactNode, useEffect, useRef } from 'react'
import { BoundaryLine, sided } from '../Boundaries.tsx'
import { splitBeside } from '../opened.ts'
import { Reach } from '../Reach.tsx'
import { dateWords } from '../time.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { cn } from '../ui/cn.ts'
import { cutTip } from '../ui/cut-tip.ts'
import { Failed, useLoad } from '../ui/failed.tsx'
import { Pane, PaneSection } from '../ui/part.tsx'
import { SIDE_SAYS } from '../ui/sides.ts'
import { updatedWords } from '../ui/update-now.tsx'
import { Waiting } from '../ui/waiting.tsx'
import { AppLogo } from './AppLogo.tsx'
import { AppMenu, useFix } from './acts.tsx'
import { aboutHref, type Connected, connectedApps, type Views } from './apps.ts'
import { ComputerSwitches } from './ComputerSwitches.tsx'
import type { Asked } from './ConnectApp.tsx'
import { AppState, needsWords } from './ConnectedApp.tsx'
import { useAsk, useConnections } from './views.tsx'

export function ConnectionBeside({
  id,
  version,
  onName,
  onPage,
}: {
  id: string // its key on Connections
  version: number
  onName: (name: string) => void
  onPage: (href: string | null) => void // a computer has a page of its own
}) {
  const { views, failed, again } = useConnections(version)
  const { ask, shown } = useAsk(views, again)
  const app = views && connectedApps(views).find((a) => a.key === id)
  const name = app?.name
  const pc = app?.computer?.id
  useEffect(() => {
    if (name) onName(name)
    onPage(pc ? `#/computer/${pc}` : null)
  }, [name, pc, onName, onPage])
  // disconnected while it was open: the panel goes with it
  const was = useRef(false)
  const gone = !!views && !app
  useEffect(() => {
    if (app) was.current = true
    else if (gone && was.current) window.location.hash = splitBeside(window.location.hash).base
  })
  return (
    <>
      {app && views ? (
        <Inside app={app} views={views} version={version} onAsk={ask} onChange={again} />
      ) : failed ? (
        <Failed className="p-4" words={failed} onRetry={again} />
      ) : gone ? (
        <p className="p-4 text-ink-3 text-md">This is not connected any more.</p>
      ) : (
        <Waiting className="p-4" />
      )}
      {shown}
    </>
  )
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function Inside(p: {
  app: Connected
  views: Views
  version: number
  onAsk: (asked: Asked) => void
  onChange: () => void
}) {
  const { app: a, views: v } = p
  const fix = useFix(p)
  const { busy, problem, act } = useAct(p.onChange)
  const { data: about, retry } = useLoad<ConnectionAboutView>(aboutHref(a, v), p.version)
  const k = a.connection
  const by = a.line?.by ?? k?.owner
  const told = k && (k.refused.length > 0 || k.leftOut > 0)
  const since = a.site?.at ?? a.computer?.pairedAt ?? about?.since
  const facts = [
    since && `${a.site ? 'Signed in' : 'Connected'} ${dateWords(since, 'day')}`,
    a.site?.on && `on ${a.site.on}`,
    by && by !== 'You' && `by ${by}`,
  ].filter(Boolean)
  // what the person let go there, then what asks first (all else it could do, said even where nothing
  // was set) and what it never does, each group under its heading as in Boundaries
  const groups = new Map(sided(about?.boundaries ?? []))
  const asks = a.asks && `${cap(a.asks)}${about?.letsGo ? ' else' : ''}`
  return (
    <Pane>
      <PaneSection>
        <div className="flex items-center gap-3">
          <AppLogo app={a} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-ink" {...cutTip(a.sub)}>
              {a.sub}
            </span>
            {facts.length > 0 && (
              <span className="truncate text-ink-3 text-sm">{facts.join(' ')}</span>
            )}
          </span>
          <AppState app={a} />
          <AppMenu {...p} />
        </div>
        {a.needs && (
          <div className="flex flex-col items-start gap-2">
            <p className="text-ink-2 text-md">{needsWords(a)}</p>
            {fix.button}
            <Refusal words={fix.problem} />
          </div>
        )}
      </PaneSection>
      {a.computer ? (
        <PaneSection title="What Alpha can reach">
          <ComputerSwitches computer={a.computer} views={v} onChange={p.onChange} />
        </PaneSection>
      ) : (
        a.can.length > 0 && (
          <PaneSection title="What Alpha can reach">
            <ul className="flex list-disc flex-col gap-1 pl-5 text-ink-2 text-md">
              {a.can.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            {a.never && <p className="text-ink-3 text-sm">{a.never}</p>}
          </PaneSection>
        )
      )}
      {(['may', 'ask', 'never'] as const).map((side) => {
        const set = groups.get(side) ?? []
        if (!set.length && !(side === 'ask' && asks)) return null
        return (
          <PaneSection key={side} title={SIDE_SAYS[side]}>
            <div className="flex flex-col">
              {side === 'ask' && asks && <p className="py-1 text-ink text-md">{asks}</p>}
              {set.map((r) => (
                <BoundaryLine key={r.id} r={r} className="pl-0" onChange={retry} />
              ))}
            </div>
          </PaneSection>
        )
      })}
      {!!about?.usedBy.length && (
        <PaneSection title="Used by">
          <ul className="flex flex-col">
            {about.usedBy.map((m) => (
              <Line key={m.id} at={m.lastRunAt} tip="When its workflows last ran">
                <a href={`#/module/${m.id}`} className="truncate text-ink hover:underline">
                  {m.name}
                </a>
              </Line>
            ))}
          </ul>
        </PaneSection>
      )}
      {!!about?.did.length && (
        <PaneSection title="Access history" note="Newest first">
          <ul className="flex flex-col">
            {about.did.map((d) => (
              <Line key={d.id} at={d.at} tip={d.by ? `${d.words}, by ${d.by}` : d.words}>
                <span className={cn('truncate', d.failed ? 'text-bad' : 'text-ink-2')}>
                  {d.words}
                </span>
                {d.by && <span className="shrink-0 text-ink-3 text-sm">{d.by}</span>}
              </Line>
            ))}
          </ul>
        </PaneSection>
      )}
      {told && (
        <PaneSection title="Left out or refused">
          <p className="flex flex-col gap-1 text-ink-3 text-sm">
            {k.leftOut > 0 && <span>Left out {k.leftOut} on the never-use list.</span>}
            <Reach connection={k} busy={busy} act={act} />
          </p>
          <Refusal words={problem} />
        </PaneSection>
      )}
    </Pane>
  )
}

// A line of the panel's lists: its words, and when at the right.
function Line({ at, tip, children }: { at: string | null; tip: string; children: ReactNode }) {
  return (
    <li className="flex min-h-8 items-center gap-2 border-hair border-t text-md first:border-t-0">
      <span className="flex min-w-0 flex-1 items-center gap-2" {...cutTip(tip)}>
        {children}
      </span>
      {at && <span className="shrink-0 text-ink-3 text-sm">{updatedWords(at)}</span>}
    </li>
  )
}
