// The questions of a form in the flow (ui-rules R16; Kenil, 14 Dec: "very easy to visualise and answer"):
// a card each for the ones worth their thought, the question large over its answer, what needs them first;
// Ask Alpha on every answer in words; the ones their defaults settled folded under, to open and change.
import type { DrawnAnswer, DrawnAnswers } from '@alpha/core/api'
import { Refusal } from '../ui/act.tsx'
import { cn } from '../ui/cn.ts'
import { Fold } from '../ui/fold.tsx'
import { Frame } from '../ui/frame.tsx'
import { Empty } from '../ui/section.tsx'
import { AskAlpha } from './AskAlpha.tsx'
import {
  AnswerBox,
  File,
  SaveDefault,
  Site,
  type Typed,
  useAnswer,
  useTyped,
  Wanted,
} from './answer.tsx'
import { needs } from './flow-words.ts'

// Worth their thought: what needs them, what does not fit, and what is new for this one. The rest is
// settled: their defaults, their own file, what the site keeps, what may stay empty.
export const toLookAt = (a: DrawnAnswer): boolean =>
  needs(a) || !!a.wrong || (a.from === 'new' && a.takes !== 'file' && a.takes !== 'site')

export function Questions({
  view,
  at,
  tab,
  onChange,
}: {
  view: DrawnAnswers
  at: string
  tab: string
  onChange: () => void
}) {
  const typed = useTyped(view.table)
  const { items } = view
  if (!items.length) return <Empty>Alpha is reading its form. Its questions show here.</Empty>
  const look = items.filter(toLookAt)
  const settled = items.filter((a) => !toLookAt(a))
  const card = (a: DrawnAnswer, small = false) => (
    <Question
      key={a.row}
      answer={a}
      view={view}
      typed={typed}
      at={at}
      tab={tab}
      small={small}
      onDone={onChange}
    />
  )
  return (
    <div className="flex flex-col gap-4">
      {!look.length && <Empty>Nothing new to answer</Empty>}
      {look.map((a) => card(a))}
      {settled.length > 0 && (
        <Fold
          summary={
            <span className="text-ink-2 text-md">
              {settled.length} more, settled{view.defaults ? ` from ${view.defaults}` : ''}
            </span>
          }
        >
          <Frame className="mt-3 divide-y divide-hair p-0">
            {settled.map((a) => card(a, true))}
          </Frame>
        </Fold>
      )}
    </div>
  )
}

function Question(props: {
  answer: DrawnAnswer
  view: DrawnAnswers
  typed: Typed
  at: string
  tab: string
  small: boolean // settled: a line of the fold, not a card
  onDone: () => void
}) {
  const { answer: a, view, small, onDone } = props
  const on = useAnswer(props)
  const waits = needs(a)
  const body =
    a.takes === 'file' ? (
      <File answer={a} />
    ) : a.takes === 'site' ? (
      <Site answer={a} />
    ) : waits && a.asks ? (
      <Wanted answer={a} asks={a.asks} onDone={onDone} />
    ) : (
      <AnswerBox answer={a} on={on} big={!small} />
    )
  const words = a.takes === 'words'
  const foot = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {view.rewrite && words && (!small || a.words.length > 60) && (
        <AskAlpha row={a.row} ask={view.rewrite} empty={!on.words} onWords={on.put} />
      )}
      {on.problem ? (
        <Refusal words={on.problem} />
      ) : on.wrong ? (
        <span className="text-warn">{on.wrong}.</span>
      ) : a.says && a.takes !== 'site' ? (
        <span className="text-ink-3">{a.says}</span>
      ) : null}
      {on.savable && !waits && (
        <span className="ml-auto">
          <SaveDefault on={on} defaults={view.defaults} />
        </span>
      )}
    </div>
  )
  if (small)
    return (
      <div className="grid items-start gap-x-6 gap-y-1.5 px-4 py-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <span className="text-ink-2 text-md">{a.name}</span>
        <div className="flex min-w-0 flex-col gap-1.5">
          {body}
          {(on.savable || on.problem || on.wrong || a.words.length > 60) && foot}
        </div>
      </div>
    )
  return (
    <Frame className={cn('flex flex-col gap-3 p-5', (waits || on.wrong) && 'border-warn/50')}>
      <h2 className="font-medium text-ink text-lg">{a.name}</h2>
      {body}
      {foot}
    </Frame>
  )
}
