// One row at a time for the person's yes (AskScreen.tsx): its short facts under its name, then what
// decides it and what was written for it at the left, which they may type over, and its document at
// the right. What the step says after a document goes under it, and every line it quotes is marked
// on the page. What they typed is kept before any answer goes, so what they see is what is sent.
import type { AskGroup, AskItemView, AskShown } from '@alpha/core/api'
import { useEffect, useRef, useState } from 'react'
import { type Answering, isField } from '../AskScreen.tsx'
import { api } from '../api.ts'
import { MarkedPdf } from '../drawn/MarkedPdf.tsx'
import { show } from '../table/values.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { FOCUS } from '../ui/field.tsx'
import { Fold } from '../ui/fold.tsx'
import { Foot } from '../ui/foot.tsx'
import { Frame } from '../ui/frame.tsx'
import { Info } from '../ui/info.tsx'
import { Pages } from '../ui/pages.tsx'
import { Answer } from '../ui/question.tsx'

type Shown<K extends AskShown['kind']> = Extract<AskShown, { kind: K }>
const isPart = (s: AskShown): s is Shown<'part'> => s.kind === 'part'
const isFiles = (s: AskShown): s is Shown<'files'> => s.kind === 'files'

// A field of a few words is a fact beside the others; longer words, and the people it names, are a
// line of their own.
const isFact = (s: Shown<'field'>) =>
  s.field.kind === 'text'
    ? String(s.value ?? '').length <= 40 && !String(s.value ?? '').includes('\n')
    : !['notes', 'relation', 'person'].includes(s.field.kind)

// What a text quotes: the lines to mark on the document it stands beside.
const quoted = (words: string) => [...words.matchAll(/“([^”]{9,})”/g)].map((m) => m[1] as string)

export function AskReview({
  items,
  at,
  help,
  onAnswer,
}: {
  items: AskItemView[]
  at: string | null
  help: string
  onAnswer: Answering
}) {
  const [on, setOn] = useState<string | null>(at)
  useEffect(() => setOn(at), [at])
  const i = Math.max(
    0,
    items.findIndex((x) => x.row === on),
  )
  const item = items[i]
  if (!item)
    return (
      <div className="px-7 py-6">
        <h1 className="flex items-center gap-1.5 font-medium font-serif text-2xl text-ink">
          Nothing to review
          {help && <Info help={help} />}
        </h1>
      </div>
    )
  return (
    <Review
      key={item.card}
      item={item}
      help={help}
      pager={
        items.length > 1 && (
          <Pages at={i} pages={items.length} onPage={(n) => setOn(items[n]?.row ?? null)} />
        )
      }
      onAnswer={onAnswer}
    />
  )
}

function Review({
  item,
  help,
  pager,
  onAnswer,
}: {
  item: AskItemView
  help: string
  pager: React.ReactNode
  onAnswer: Answering
}) {
  const { busy, problem, act } = useAct()
  const [saying, setSaying] = useState(false)
  // what they typed over, by row, until it is kept
  const typed = useRef(new Map<string, { table: string; field: string; words: string }>())
  const keepTyped = async () => {
    for (const [row, t] of [...typed.current]) {
      await api.post(`/api/tables/${t.table}/rows/${row}`, { field: t.field, value: t.words })
      if (typed.current.get(row) === t) typed.current.delete(row)
    }
  }
  const answer = (words: string, said: string) =>
    act(async () => {
      await keepTyped()
      await onAnswer(item, words, said)
    })
  const first = item.shows.findIndex(isFiles)
  const left = first < 0 ? item.shows : item.shows.slice(0, first)
  const right = first < 0 ? [] : item.shows.slice(first)
  const facts = item.shows.filter(isField).filter(isFact)
  const lines = left.filter(isField).filter((s) => !isFact(s))
  const under = right.filter(isField).filter((s) => !isFact(s))
  const words = (s: Shown<'field'>) => show(s.field, s.value, item.names)
  const marks = under.flatMap((s) => quoted(words(s)))
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-4 px-7 py-6">
          <header className="flex flex-col gap-1">
            <div className="flex items-center gap-3">
              <h1 className="flex min-w-0 items-center gap-1.5 font-medium font-serif text-2xl text-ink">
                <a href={`#/row/${item.row}`} className="truncate hover:underline">
                  {item.name}
                </a>
                {help && <Info help={help} />}
              </h1>
              <span className="ml-auto text-ink-3 text-sm">{pager}</span>
            </div>
            {facts.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-3 text-md">
                {facts.map((s) =>
                  !words(s) ? null : s.field.kind === 'link' ? (
                    <a
                      key={s.field.id}
                      href={String(s.value)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      {s.field.name}
                    </a>
                  ) : (
                    <span key={s.field.id}>{words(s)}</span>
                  ),
                )}
              </div>
            )}
          </header>
          <div
            className={cn(
              'grid items-start gap-4',
              right.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
            )}
          >
            <div className="flex min-w-0 flex-col gap-4">
              {lines.length > 0 && (
                <Frame className="flex flex-col gap-2.5">
                  {lines.map((s) => (
                    <Said key={s.field.id} name={s.field.name} words={words(s) || 'None'} />
                  ))}
                </Frame>
              )}
              {left
                .filter(isPart)
                .map((p) =>
                  p.groups.map((g) => (
                    <Written
                      key={`${p.table.id}:${g.name}`}
                      group={g}
                      table={p.table.name}
                      onType={(row, field, w) =>
                        typed.current.set(row, { table: p.table.id, field, words: w })
                      }
                      onLeave={() => void act(keepTyped)}
                    />
                  )),
                )}
            </div>
            {right.length > 0 && (
              <div className="flex min-w-0 flex-col gap-4">
                {right.filter(isFiles).map((s) => (
                  <Frame key={s.name} className="flex flex-col gap-3">
                    {under.map((u) => (
                      <Said key={u.field.id} name={u.field.name} words={words(u) || 'Nothing'} />
                    ))}
                    {s.files[0] ? (
                      s.files[0].pdf ? (
                        <MarkedPdf file={s.files[0]} marks={marks} />
                      ) : (
                        <a href={`#/file/${s.files[0].hash}`} className="text-accent">
                          {s.files[0].name}
                        </a>
                      )
                    ) : (
                      <p className="text-ink-3">No {s.name} on it.</p>
                    )}
                  </Frame>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="border-line border-t bg-surface px-7 py-3">
        {saying && item.change ? (
          <div className="mb-2.5">
            <Answer
              autoFocus
              busy={busy}
              placeholder="What to change, in your own words"
              label="Do it again"
              onAnswer={(w) =>
                void answer(w, `${item.change} does it again, and it comes back here.`)
              }
            />
          </div>
        ) : null}
        <Foot
          words={
            problem ? (
              <Refusal words={problem} />
            ) : item.sites.length ? (
              <span className="text-ink-3 text-sm">
                {item.yes} sends it on {item.sites.join(', ')} as you
              </span>
            ) : undefined
          }
          others={
            <>
              {item.no && (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void answer(item.no ?? '', `${item.name}: ${item.no}.`)}
                >
                  {item.no}
                </Button>
              )}
              {item.change && (
                <Button aria-expanded={saying} disabled={busy} onClick={() => setSaying((s) => !s)}>
                  Say what to change
                </Button>
              )}
            </>
          }
        >
          <Button
            variant="primary"
            busy={busy}
            onClick={() =>
              void answer(
                item.yes,
                item.sites.length
                  ? `${item.name}: it is being sent now.`
                  : `${item.name}: it goes on.`,
              )
            }
          >
            {item.sites.length && !/send/i.test(item.yes) ? `${item.yes} and send` : item.yes}
          </Button>
        </Foot>
      </div>
    </div>
  )
}

// A field in words: its name, then what it says, each of its lines on one.
function Said({ name, words }: { name: string; words: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-medium text-ink-3 text-sm">{name}</span>
      <span className="whitespace-pre-wrap text-ink text-md">{words.replace(/\n{2,}/g, '\n')}</span>
    </div>
  )
}

// What was written for the row, a box each to type over; the last group starts folded.
function Written({
  group,
  table,
  onType,
  onLeave,
}: {
  group: AskGroup
  table: string
  onType: (row: string, field: string, words: string) => void
  onLeave: () => void
}) {
  const title = group.name ?? table
  const boxes = (
    <div className="flex flex-col gap-3">
      {group.items.map((i) => (
        <Written1 key={i.row} item={i} onType={onType} onLeave={onLeave} />
      ))}
    </div>
  )
  return (
    <Frame className="flex flex-col gap-3">
      {group.fold ? (
        <Fold
          summary={
            <span className="font-medium text-ink">
              {title} <span className="font-normal text-ink-3">{group.items.length}</span>
            </span>
          }
        >
          <div className="mt-3">{boxes}</div>
        </Fold>
      ) : (
        <>
          <h2 className="font-medium font-serif text-ink text-xl">{title}</h2>
          {boxes}
        </>
      )}
    </Frame>
  )
}

function Written1({
  item,
  onType,
  onLeave,
}: {
  item: AskGroup['items'][number]
  onType: (row: string, field: string, words: string) => void
  onLeave: () => void
}) {
  const [words, setWords] = useState(item.words)
  const box = useRef<HTMLTextAreaElement>(null)
  // as tall as its words, measured again as they change or the column does
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again as the words change
  useEffect(() => {
    const el = box.current
    if (!el) return
    let width = 0
    const fit = () => {
      if (el.clientWidth === width && el.style.height) return
      width = el.clientWidth
      el.style.height = '0'
      el.style.height = `${el.scrollHeight + 2}px`
    }
    el.style.height = ''
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    return () => seen.disconnect()
  }, [words])
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium text-ink-2 text-sm">{item.name}</span>
      <textarea
        ref={box}
        rows={1}
        value={words}
        placeholder="No answer"
        onChange={(e) => {
          setWords(e.target.value)
          onType(item.row, item.field, e.target.value)
        }}
        onBlur={() => words !== item.words && onLeave()}
        className={cn(
          'w-full resize-none overflow-hidden rounded-md border border-line bg-surface px-2.5 py-1 text-ink text-md placeholder:text-warn',
          FOCUS,
        )}
      />
    </label>
  )
}
