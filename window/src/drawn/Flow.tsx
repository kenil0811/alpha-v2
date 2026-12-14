// A row's own page as a flow (the kit format's flow; ui-rules R16; Kenil, 14 Dec: "more like a flow"): its
// steps one at a time, read what it is, settle its document, answer, send, with Back and Next at the
// foot and nothing else to look at. At the head its place among the rows that need the person, with the
// way to the one before and after; once one is sent the next opens by itself. Details shows the row as
// any other.
import type { DrawnAnswers, DrawnDocument, DrawnView, RowPageView, RowTab } from '@alpha/core/api'
import { Check } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { api } from '../api.ts'
import { RowButtonBar, useMoves } from '../table/RowButtons.tsx'
import { Refusal, useAct } from '../ui/act.tsx'
import { InBar } from '../ui/bar-slot.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { useLoad } from '../ui/failed.tsx'
import { Frame } from '../ui/frame.tsx'
import { notify } from '../ui/notice.tsx'
import { Pages } from '../ui/pages.tsx'
import { DrawnTab } from './DrawnTab.tsx'
import { needs, toLookAtCount } from './flow-words.ts'
import { RowHead } from './RowHead.tsx'

// The step each row was left on, for the way back to it while the window is open.
const left = new Map<string, number>()

export function Flow({
  view,
  tabs,
  version,
  title,
  onDetails,
}: {
  view: RowPageView
  tabs: RowTab[]
  version: number
  title: ReactNode
  onDetails: () => void
}) {
  const row = view.row.id
  const steps = (view.flow?.steps ?? []).flatMap((id) => tabs.find((t) => t.id === id) ?? [])
  const last = steps.some((t) => t.draws?.as === 'answers')
  const names = [...steps.map((t) => t.title), ...(last ? ['Send'] : [])]
  const [at, setAt] = useState(Math.min(left.get(row) ?? 0, names.length - 1))
  const go = (n: number) => {
    const to = Math.max(0, Math.min(n, names.length - 1))
    left.set(row, to)
    setAt(to)
  }
  const step = steps[at]
  const waits = steps.find((t) => t.draws?.as === 'answers')?.waits ?? 0
  const { turn } = view
  const { moves, move, busy, problem } = useMoves(view.row)
  const no = moves.find((m) => m.name === view.flow?.no)
  // the next that needs them, once this one is done with: the one after it, else the first
  const after = turn?.rows[turn.at + 1] ?? turn?.rows.find((id) => id !== row)
  const on = (id: string | null | undefined) => {
    window.location.hash = id ? `#/row/${id}` : `#/table/${view.table.id}`
  }
  return (
    <div className="@container flex h-full min-h-0 flex-col">
      <InBar>{title}</InBar>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-4xl flex-col gap-5 px-8 pt-5 pb-10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-3 text-sm">
            <a href={`#/table/${view.table.id}`} className="hover:text-ink">
              All {view.table.name.toLowerCase()}
            </a>
            <button type="button" onClick={onDetails} className="hover:text-ink">
              Details
            </button>
            {turn && turn.rows.length > 1 && (
              <span className="ml-auto flex items-center gap-2">
                Needs you
                <Pages at={turn.at} pages={turn.rows.length} onPage={(n) => on(turn.rows[n])} />
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-medium font-serif text-2xl text-ink">{view.title}</h1>
            <RowHead view={view} quiet />
          </div>
          <ol className="flex overflow-hidden rounded-lg border border-line bg-surface">
            {names.map((n, i) => (
              <li key={n} className="min-w-0 flex-1 border-hair border-l first:border-l-0">
                <button
                  type="button"
                  aria-current={i === at ? 'step' : undefined}
                  onClick={() => go(i)}
                  className={cn(
                    'flex w-full items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-md transition-colors',
                    i === at
                      ? 'border-b-accent font-medium text-ink'
                      : 'border-b-transparent text-ink-2 hover:bg-hover',
                  )}
                >
                  {i < at && !(steps[i]?.draws?.as === 'answers' && waits > 0) && (
                    <Check aria-hidden className="size-3.5 text-good" />
                  )}
                  <span className="truncate">{n}</span>
                  {steps[i]?.draws?.as === 'answers' && waits > 0 && (
                    <span className="rounded-full bg-warn-soft px-1.5 font-medium text-sm text-warn">
                      {waits}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
          {step ? (
            <DrawnTab
              key={`${row}:${step.id}`}
              row={row}
              tab={step}
              name={view.title}
              version={version}
              flow
            />
          ) : (
            <Send
              view={view}
              steps={steps}
              version={version}
              onStep={go}
              onSent={() => {
                left.delete(row)
                on(after)
              }}
            />
          )}
        </div>
      </div>
      <div className="border-line border-t bg-surface px-8 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          {at > 0 ? (
            <Button onClick={() => go(at - 1)}>Back</Button>
          ) : no ? (
            <Button busy={busy} onClick={() => move(no.name, (ok) => ok && on(after))}>
              {no.name}
            </Button>
          ) : (
            <span />
          )}
          <Refusal words={problem} />
          {at < names.length - 1 && (
            <Button variant="primary" onClick={() => go(at + 1)}>
              Next: {names[at + 1]}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// The last look: what goes, where and as whom, and the yes; or why it cannot go yet, with the way to it.
function Send({
  view,
  steps,
  version,
  onStep,
  onSent,
}: {
  view: RowPageView
  steps: RowTab[]
  version: number
  onStep: (n: number) => void
  onSent: () => void
}) {
  const row = view.row.id
  const of = (as: 'answers' | 'document') => steps.findIndex((t) => t.draws?.as === as)
  const path = (i: number) =>
    i < 0 ? null : `/api/rows/${row}/drawn?tab=${encodeURIComponent(steps[i]?.id ?? '')}`
  const answers = useLoad<DrawnView>(path(of('answers')), version)
  const doc = useLoad<DrawnView>(path(of('document')), version)
  const { busy, problem, act } = useAct(answers.retry)
  const a = answers.data?.as === 'answers' ? (answers.data as DrawnAnswers) : null
  const d = doc.data?.as === 'document' ? (doc.data as DrawnDocument) : null
  if (!a) return null
  const typed = a.items.filter((x) => x.words && x.takes !== 'file')
  const site = a.items.filter((x) => x.takes === 'site')
  const missing = a.items.filter((x) => needs(x) || x.wrong)
  const sites = a.yes?.sites.join(', ')
  const line = (key: string, words: ReactNode, step: number) => (
    <li key={key} className="flex items-center gap-3 px-5 py-3.5">
      <Check aria-hidden className="size-4 shrink-0 text-good" />
      <span className="min-w-0 flex-1 text-base text-ink">{words}</span>
      {step >= 0 && (
        <button
          type="button"
          onClick={() => onStep(step)}
          className="text-accent text-sm hover:underline"
        >
          Change
        </button>
      )}
    </li>
  )
  return (
    <div className="flex flex-col gap-4">
      <Frame className="p-0">
        <ul className="flex flex-col divide-y divide-hair">
          {d?.file && line('doc', `${d.kind}: ${d.file.name}`, of('document'))}
          {typed.length > 0 &&
            line('answers', toLookAtCount(typed, a.defaults ?? 'your defaults'), of('answers'))}
          {site.length > 0 &&
            line('site', `${site.map((x) => x.name).join(', ')}, from your profile there`, -1)}
        </ul>
      </Frame>
      {missing.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warn/40 bg-warn-soft/50 px-5 py-3.5">
          <span className="min-w-0 flex-1 text-base text-ink">
            {missing.length === 1
              ? `One answer needs you first: ${missing[0]?.name}`
              : `${missing.length} answers need you first`}
          </span>
          <Button onClick={() => onStep(of('answers'))}>Answer</Button>
        </div>
      ) : a.yes ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="min-w-0 flex-1 text-ink-3 text-md">
            {sites
              ? `Alpha fills this in on ${sites} as you, and sends it.`
              : 'It goes on as it is here.'}
          </span>
          <Button
            variant="primary"
            busy={busy}
            onClick={() =>
              void act(() => api.post(`/api/cards/${a.yes?.card}`, { answer: a.yes?.label })).then(
                (ok) => {
                  if (!ok) return
                  notify({ words: `${view.title}: Alpha is sending it now.` })
                  onSent()
                },
              )
            }
          >
            {a.yes.label}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="min-w-0 flex-1 text-ink-2 text-md">
            It cannot go yet: see above where it stands. Once it can, the button is here.
          </span>
          <RowButtonBar row={view.row} />
        </div>
      )}
      <Refusal words={problem} />
    </div>
  )
}
