// The questions a form asks, one list (Kenil, 14 Dec): each with what goes in, in a box of the kind
// the form takes, and marked with where it is from: the person's defaults, or new for this row. What
// waits for them comes first. Any answer is saved as their default in one press. The yes sits at the
// foot and is there to press once every answer stands and fits; what was typed is kept before it
// goes, so what they see is what is sent. Once it has gone out the answers are read, not changed.
import type { DrawnAnswer, DrawnAnswers } from '@alpha/core/api'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { Foot } from '../ui/foot.tsx'
import { Frame } from '../ui/frame.tsx'
import { notify } from '../ui/notice.tsx'
import { Pill } from '../ui/pill.tsx'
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

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export function Answers({
  view,
  name,
  at,
  tab,
  onChange,
}: {
  view: DrawnAnswers
  name: string
  at: string // where an answer is saved as the default
  tab: string
  onChange: () => void
}) {
  const { items, waits, defaults, over } = view
  const { busy, problem, act } = useAct(onChange)
  const typed = useTyped(view.table)
  const approve = () =>
    void act(async () => {
      await typed.keep()
      await api.post(`/api/cards/${view.yes?.card}`, { answer: view.yes?.label })
    }).then((ok) => ok && notify({ words: `${name}: Alpha is sending it now.` }))
  if (!items.length) return <Empty>What its form asks shows here once Alpha has read it.</Empty>
  const from = (is: DrawnAnswer['from'][]) => items.filter((a) => is.includes(a.from)).length
  const known = from(['defaults'])
  const fresh = from(['new', 'changed'])
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-3 text-sm">
        <span>{count(items.length, 'question')}</span>
        {waits > 0 && (
          <span className="flex items-center gap-1.5">
            <Pill tone="warn">{waits}</Pill> {waits === 1 ? 'needs' : 'need'} you
          </span>
        )}
        {fresh > 0 && (
          <span className="flex items-center gap-1.5">
            <Pill tone="accent">{fresh}</Pill> for this one alone
          </span>
        )}
        {known > 0 && defaults && (
          <span className="flex items-center gap-1.5">
            <Pill>{known}</Pill> from {defaults}
          </span>
        )}
      </div>
      <Frame className="divide-y divide-hair overflow-hidden p-0">
        {items.map((a) => (
          <Line
            key={a.row}
            answer={a}
            view={view}
            typed={typed}
            at={at}
            tab={tab}
            onDone={onChange}
          />
        ))}
      </Frame>
      {!over && (
        <div className="-mx-8 -mb-12 sticky bottom-0 border-line border-t bg-surface px-8 py-3">
          <Foot
            words={
              problem ? (
                <Refusal words={problem} />
              ) : (
                <span className="text-ink-3 text-sm">
                  {waits
                    ? `${count(waits, 'answer')} at the top ${waits === 1 ? 'needs' : 'need'} you first`
                    : view.yes
                      ? view.yes.sites.length
                        ? `Alpha fills this in on ${view.yes.sites.join(', ')} as you, and sends it`
                        : 'Goes on as it is here'
                      : 'Alpha is still getting it ready'}
                </span>
              )
            }
          >
            <Button
              variant="primary"
              busy={busy}
              disabled={waits > 0 || !view.yes}
              onClick={approve}
            >
              {view.yes?.label ?? 'Approve and submit'}
            </Button>
          </Foot>
        </div>
      )}
    </div>
  )
}

// One question: what it asks and where its answer is from at the left, the answer at the right, with
// what the form says of it, what is wrong with it and Save as default under it.
function Line(props: {
  answer: DrawnAnswer
  view: DrawnAnswers
  typed: Typed
  at: string
  tab: string
  onDone: () => void
}) {
  const { answer: a, view, onDone } = props
  const { over, defaults } = view
  const on = useAnswer(props)
  const { words, wrong } = on
  const waits = !over && needs(a)
  return (
    <div
      className={cn(
        'grid gap-x-6 gap-y-2 px-4 py-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
        waits || (wrong && !over)
          ? 'bg-warn-soft/50'
          : (a.from === 'new' || a.from === 'changed') && 'bg-accent-soft/50',
      )}
    >
      <div className="flex min-w-0 flex-col items-start gap-1">
        <span className="text-ink text-md">{a.name}</span>
        {waits ? (
          <Pill tone="warn">Needs your answer</Pill>
        ) : wrong && !over ? (
          <Pill tone="warn">Does not fit</Pill>
        ) : a.from === 'defaults' ? (
          <Pill>{defaults}</Pill>
        ) : a.from ? (
          <Pill tone="accent">
            {a.from === 'new' ? 'New for this one' : 'Changed for this one'}
          </Pill>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        {a.takes === 'file' ? (
          <File answer={a} />
        ) : a.takes === 'site' ? (
          <Site answer={a} />
        ) : waits && a.asks ? (
          <Wanted answer={a} asks={a.asks} onDone={onDone} />
        ) : over ? (
          <span className="whitespace-pre-wrap text-ink text-md">{a.words || '–'}</span>
        ) : (
          <AnswerBox answer={a} on={on} />
        )}
        {a.takes !== 'file' && a.takes !== 'site' && (
          <div className="flex min-h-5 flex-wrap items-center gap-x-3 text-sm">
            {on.problem ? (
              <Refusal words={on.problem} />
            ) : wrong ? (
              <span className="text-warn">{wrong}.</span>
            ) : a.says && !over ? (
              <span className="text-ink-3">{a.says}</span>
            ) : !a.needed && !words && !over ? (
              <span className="text-ink-3">The form can go without it</span>
            ) : null}
            {view.rewrite && a.takes === 'words' && a.words.length > 60 && (
              <AskAlpha row={a.row} ask={view.rewrite} empty={!words} onWords={on.put} />
            )}
            {on.savable && !waits && (
              <span className="ml-auto">
                <SaveDefault on={on} defaults={defaults} />
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
