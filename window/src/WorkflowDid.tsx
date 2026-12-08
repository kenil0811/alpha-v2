// What a workflow's step uses and what it did, in words, shared by its tiles (on Setup and its own
// page) and its panel (ui-rules M6, M7). Every count is the step's own run's record (rules W10)
// and opens the rows it counts beside the page.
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

// One row of a table in its own name ("Jobs" a job, "Companies" a company), as the core says a
// start ("when a job becomes Shortlisted").
export function oneRow(table: string): string {
  const t = table.toLowerCase()
  if (t.endsWith('ies')) return `${t.slice(0, -3)}y`
  if (/(ss|x|ch|sh)es$/.test(t)) return t.slice(0, -2)
  return t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t
}
// a table's rows counted in its own name: "6 sources", "1 source"
export const rowsOf = (n: number, table: string) =>
  `${n} ${n === 1 ? oneRow(table) : table.toLowerCase()}`

// A count that opens the rows it counts beside the page.
export function Count({ href, tone, children }: { href: string; tone?: 'warn'; children: string }) {
  return (
    <a href={href} className={cn('hover:underline', tone === 'warn' ? 'text-warn' : 'text-ink')}>
      {children}
    </a>
  )
}

// What a step uses, in light words on the top of its tile: the list it reads, the lines it decides
// by, the agent it hands its work to; failing those, what it marks, or the rows it takes.
export function usesOf(w: WorkflowView, s: StepView): string | undefined {
  const parts: string[] = []
  if (s.reads) {
    parts.push(rowsOf(s.reads.on + s.reads.off, s.reads.name))
    if (s.reads.off) parts.push(`${s.reads.off} switched off`)
  }
  if (s.lines) parts.push(`${s.lines.count} ${s.lines.count === 1 ? 'line' : 'lines'}`)
  if (s.kind === 'wakes' && w.agent) parts.push(`Done by ${w.agent.name}`)
  if (parts.length) return parts.join(' · ')
  const marks = s.outcomes.flatMap((o) => Object.values(o.sets ?? {}))
  if (marks.length) return `Marks ${marks.join(', ')}`
  return s.works ? `Each ${oneRow(s.works.name)}` : undefined
}

// What a step did in the run shown, from its own run's records (rules W10), in three kinds: what
// it did, trouble (amber where a row failed or the run stopped there, red where it failed) and
// where its rows went next. None where the run never came to it: its tile is quiet. On a tile the
// run's line beside it has said where the run stopped, so the tile does not say Stopped again; the
// step's panel, with no such line, does (`alone`).
export interface Did {
  said: ReactNode[]
  trouble: ReactNode[]
  next: ReactNode[]
}

export function didOf(w: WorkflowView, s: StepView, alone = false): Did | null {
  const last = s.last
  if (!w.shown || !last) return null
  const reads = !!s.reads
  const noun = (s.reads ?? s.works)?.name ?? 'rows'
  const said: ReactNode[] = []
  const trouble: ReactNode[] = []
  if (last.state === 'running')
    said.push(
      <Busy key="live">
        {last.live
          ? `${reads ? 'Reading' : 'Working through'} ${last.live.done} of ${rowsOf(last.live.of, noun)}`
          : 'In progress'}
      </Busy>,
    )
  else if (last.list) {
    const l = last.list
    if (l.of === 0) said.push(<span key="none">{`No ${noun.toLowerCase()} to work on`}</span>)
    // none read is said by what failed or was left, not as "0 of 5 read"
    else if (reads && (l.done || !(l.failed || l.left)))
      said.push(
        <Count key="done" href={ranHref(last.run, 'done')}>
          {`${l.done} of ${l.of} read`}
        </Count>,
      )
    if (l.failed)
      trouble.push(
        <Count key="failed" href={ranHref(last.run, 'failed')} tone="warn">
          {`${l.failed} ${reads ? 'could not be read' : 'failed'}`}
        </Count>,
      )
    if (l.left)
      trouble.push(
        <Count key="left" href={ranHref(last.run, 'left')} tone="warn">
          {`${alone && last.state === 'stopped' ? 'Stopped, ' : ''}${l.left} left for the next run`}
        </Count>,
      )
  }
  // the fields an outcome sets are said by its count, not again as fields
  const marked = new Set(s.outcomes.flatMap((o) => Object.keys(o.sets ?? {})))
  for (const t of last.wrote) {
    if (t.added)
      said.push(
        <Count key={`a${t.id}`} href={ranHref(last.run, 'added', t.id)}>
          {`${t.added} new ${t.added === 1 ? oneRow(t.name) : t.name.toLowerCase()}`}
        </Count>,
      )
    const fields = t.fields.filter((f) => !marked.has(f.name))
    if (t.changed && (fields.length || !t.fields.length))
      said.push(
        <Count key={`c${t.id}`} href={ranHref(last.run, 'changed', t.id)}>
          {fields.length
            ? `${fields.map((f) => f.name).join(' and ')} set on ${rowsOf(fields.length === 1 ? (fields[0]?.rows ?? t.changed) : t.changed, t.name)}`
            : `${rowsOf(t.changed, t.name)} changed`}
        </Count>,
      )
  }
  for (const o of s.outcomes) {
    const n = last.outcomes[o.name] ?? 0
    if (!n || !o.sets) continue
    said.push(
      <Count key={`o${o.name}`} href={ranHref(last.run, 'outcome', o.name)}>
        {`${n} marked ${Object.values(o.sets).join(', ')}`}
      </Count>,
    )
  }
  if (last.task)
    said.push(
      <a key="task" href={`#/tasks/${last.task.id}`} className="text-ink hover:underline">
        {`${w.agent?.name ?? 'Its agent'}’s task`}
      </a>,
    )
  if (last.state === 'failed')
    trouble.push(
      <span key="failed" className="text-bad">
        Failed{last.words ? `: ${last.words}` : ''}
      </span>,
    )
  else if (alone && last.state === 'stopped' && !last.list?.left)
    trouble.push(
      <span key="stopped" className="text-warn">
        Stopped
      </span>,
    )
  if (!said.length && !trouble.length) said.push(<span key="none">Changed nothing</span>)
  return { said, trouble, next: leadsOn(w, s) }
}

// What a step did, a line each: what it did, then its trouble, then where its rows went.
export function DidLines({ did }: { did: Did }) {
  return (
    <>
      {did.said.length > 0 && <OneLine parts={did.said} />}
      {did.trouble.length > 0 && <OneLine parts={did.trouble} />}
      {did.next.map((n, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: in the order the workflow leads on
        <span key={i}>{n}</span>
      ))}
    </>
  )
}

// Where its rows go next: an outcome another workflow starts on, opening that workflow; "passed on"
// once its last run marked some, the outcome named where the step has more than one.
export function leadsOn(w: WorkflowView, s: StepView, outcome?: string): ReactNode[] {
  const leads = w.leadsTo.filter(
    (l) => l.step === s.name && (outcome === undefined || l.outcome === outcome),
  )
  return leads.map((l) => {
    const n = s.last?.outcomes[l.outcome] ?? 0
    const marked = Object.values(s.outcomes.find((o) => o.name === l.outcome)?.sets ?? {})
    const which = leads.length > 1 ? `${marked.join(', ') || l.outcome} ` : ''
    return (
      <a
        key={`${l.outcome}/${l.workflow.id}`}
        href={`#/automation/${l.workflow.id}`}
        className="text-accent hover:underline"
      >
        {`${which}${n ? 'passed' : 'goes'} on to ${l.workflow.name}`}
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
