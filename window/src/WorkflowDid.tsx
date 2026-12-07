// What a workflow's step uses and what it did, in words, shared by the Workflows card on Setup and
// a step's panel (ui-rules M6, M7). Every count is the step's own run's record (rules W10) and opens
// the rows it counts beside the page.
import type { StepView, WorkflowView } from '@alpha/core/api'
import type { ReactNode } from 'react'
import { ranHref } from './opened.ts'
import { dateWords, dayWords } from './time.ts'
import { Busy } from './ui/busy.tsx'
import { cn } from './ui/cn.ts'

// a time just gone, as a day and a clock all the same: "today at 12:41", never "now"
export const atWords = (at: string) => {
  const d = dayWords(at)
  return d === 'now' ? `today at ${dateWords(at, 'clock')}` : d
}

const lower = (name: string) => name.toLowerCase()
// a table's rows counted in its own name: "6 sources", "1 source"
export const rowsOf = (n: number, table: string) =>
  `${n} ${n === 1 ? lower(table).replace(/s$/, '') : lower(table)}`

// A count that opens the rows it counts beside the page.
export function Count({ href, tone, children }: { href: string; tone?: 'warn'; children: string }) {
  return (
    <a href={href} className={cn('hover:underline', tone === 'warn' ? 'text-warn' : 'text-ink')}>
      {children}
    </a>
  )
}

// What a step did in the run shown, from its own run's records: its list worked through, the rows
// it added and changed, those an outcome marked, its agent's task; trouble where it happened, red
// only for a step that failed. Each is one piece: the card joins them on one line, the panel
// stacks them.
export function didOf(w: WorkflowView, s: StepView): ReactNode[] {
  const last = s.last
  if (!w.shown) return [<span key="none">Not run yet</span>]
  // a run under way has not come to it yet; one that ended never did
  if (!last)
    return [<span key="none">{w.shown.state === 'running' ? 'Waiting' : 'Not reached'}</span>]
  const reads = !!s.reads
  const noun = (s.reads ?? s.works)?.name ?? 'rows'
  const out: ReactNode[] = []
  if (last.state === 'running')
    out.push(
      <Busy key="live">
        {last.live
          ? `${reads ? 'Reading' : 'Working through'} ${last.live.done} of ${rowsOf(last.live.of, noun)}`
          : 'In progress'}
      </Busy>,
    )
  else if (last.list) {
    const l = last.list
    out.push(
      <Count key="done" href={ranHref(last.run, 'done')}>
        {`${l.done} of ${l.of} ${reads ? 'read' : 'done'}`}
      </Count>,
    )
    if (l.failed)
      out.push(
        <Count key="failed" href={ranHref(last.run, 'failed')} tone="warn">
          {`${l.failed} ${reads ? 'could not be read' : 'failed'}`}
        </Count>,
      )
    if (l.left)
      out.push(
        <Count key="left" href={ranHref(last.run, 'left')}>
          {`${l.left} not reached`}
        </Count>,
      )
  }
  for (const t of last.wrote) {
    if (t.added)
      out.push(
        <Count key={`a${t.id}`} href={ranHref(last.run, 'added', t.id)}>
          {`${t.added} added to ${t.name}`}
        </Count>,
      )
    if (t.changed)
      out.push(
        <Count key={`c${t.id}`} href={ranHref(last.run, 'changed', t.id)}>
          {`${t.changed} changed in ${t.name}`}
        </Count>,
      )
  }
  for (const o of s.outcomes) {
    const n = last.outcomes[o.name] ?? 0
    if (!n || !o.sets) continue
    out.push(
      <Count key={`o${o.name}`} href={ranHref(last.run, 'outcome', o.name)}>
        {`${n} marked ${Object.values(o.sets).join(', ')}`}
      </Count>,
    )
  }
  if (last.task)
    out.push(
      <a key="task" href={`#/tasks/${last.task.id}`} className="text-ink hover:underline">
        {`${w.agent?.name ?? 'Its agent'}’s task`}
      </a>,
    )
  if (last.state === 'failed')
    out.push(
      <span key="failed" className="text-bad">
        Failed{last.words ? `: ${last.words}` : ''}
      </span>,
    )
  else if (last.state === 'stopped')
    out.push(
      <span key="stopped" className="text-ink-3">
        Stopped{last.words ? `: ${last.words}` : ''}
      </span>,
    )
  if (!out.length) out.push(<span key="none">Changed nothing</span>)
  return out
}

// Where its rows go next: an outcome another workflow starts on, opening that workflow; one
// outcome's alone where it is named.
export function leadsOn(w: WorkflowView, s: StepView, outcome?: string): ReactNode[] {
  return w.leadsTo
    .filter((l) => l.step === s.name && (outcome === undefined || l.outcome === outcome))
    .map((l) => {
      const marked = Object.values(s.outcomes.find((o) => o.name === l.outcome)?.sets ?? {})
      return (
        <a
          key={`${l.outcome}/${l.workflow.id}`}
          href={`#/automation/${l.workflow.id}`}
          className="text-accent hover:underline"
        >
          {`${marked.join(', ') || l.outcome} rows go on to ${l.workflow.name}`}
        </a>
      )
    })
}

// pieces on one line, a dot between; a piece that is nothing (null, false, '') is left out
export function OneLine({ parts, className }: { parts: ReactNode[]; className?: string }) {
  return (
    <span className={className}>
      {parts
        .filter((p) => p !== null && p !== undefined && p !== false && p !== '')
        .map((p, i) => (
          <span key={i}>
            {i > 0 && <span className="text-ink-3"> · </span>}
            {p}
          </span>
        ))}
    </span>
  )
}

// the address of a step's panel, opened beside the page: the step by its place in its workflow
export const stepHref = (workflow: string, index: number) =>
  `#/automation/${workflow}?step=${index + 1}`
