// The questions that wait for the person (AskScreen.tsx), each asked once however many rows wait on
// it: the answers it offers to press, a box for their own words, who waits on it, and a tick where
// the answer may hold for more than this once.
import type { AskItemView } from '@alpha/core/api'
import { useState } from 'react'
import { type Answering, isField } from '../AskScreen.tsx'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { DoneTick } from '../ui/done-tick.tsx'
import { Field } from '../ui/field.tsx'
import { Frame } from '../ui/frame.tsx'
import { Info } from '../ui/info.tsx'

// the rows a question's relation names: who waits on it
const waitsOn = (i: AskItemView): { id: string; name: string }[] =>
  i.shows
    .filter(isField)
    .flatMap((s) =>
      s.field.kind === 'relation'
        ? [s.value ?? []].flat().map((id) => ({ id: String(id), name: i.names[String(id)] ?? '…' }))
        : [],
    )

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const listed = (names: string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

export function AskQuestions({
  items,
  help,
  onAnswer,
}: {
  items: AskItemView[]
  help: string
  onAnswer: Answering
}) {
  // what was answered here stays, said as answered, until the person leaves
  const [answered, setAnswered] = useState<{ card: string; name: string; words: string }[]>([])
  const waiting = new Set(items.flatMap((i) => waitsOn(i).map((w) => w.id))).size
  // what they are, as their table calls them: 4 applications
  const of = items.flatMap((i) => i.shows.filter(isField)).find((s) => s.of)?.of ?? 'Rows'
  const named = waiting === 1 ? of.toLowerCase().replace(/s$/, '') : of.toLowerCase()
  const title = !items.length
    ? 'Nothing to ask you'
    : waiting
      ? `${count(items.length, 'answer')} ${items.length === 1 ? 'moves' : 'move'} ${waiting} ${named} on`
      : `${count(items.length, 'question')} for you`
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-page flex-col gap-3 px-7 py-6">
        <h1 className="flex items-center gap-1.5 font-medium font-serif text-2xl text-ink">
          {title}
          {help && <Info help={help} />}
        </h1>
        {items.map((i) => (
          <Asked
            key={i.card}
            item={i}
            onAnswer={async (words) => {
              await onAnswer(i, words, 'Kept, and what waited on it goes on.')
              setAnswered((a) => [...a, { card: i.card, name: i.name, words }])
            }}
          />
        ))}
        {answered.map((a) => (
          <Frame key={a.card} className="flex items-center gap-2.5 py-3 text-ink-3">
            <DoneTick done className="size-4 shrink-0 text-good" />
            <span className="min-w-0 flex-1 truncate">{a.name}</span>
            <span className="min-w-0 truncate text-ink">{a.words}</span>
          </Frame>
        ))}
      </div>
    </div>
  )
}

function Asked({
  item,
  onAnswer,
}: {
  item: AskItemView
  onAnswer: (words: string) => Promise<void>
}) {
  const [typed, setTyped] = useState('')
  const [on, setOn] = useState(item.tick?.on ?? true)
  const { busy, problem, act } = useAct()
  const who = waitsOn(item)
  const save = (words: string) =>
    act(async () => {
      if (item.tick && on !== item.tick.on)
        await api.post(`/api/tables/${item.table.id}/rows/${item.row}`, {
          field: item.tick.field,
          value: on ? 'Yes' : 'No',
        })
      await onAnswer(words)
    })
  return (
    <Frame className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-medium text-ink text-lg">{item.name}</h2>
        {who.length > 0 && (
          <p className="text-ink-3 text-sm">
            For{' '}
            {who.length > 3
              ? `${who
                  .slice(0, 3)
                  .map((w) => w.name)
                  .join(', ')} and ${who.length - 3} more`
              : listed(who.map((w) => w.name))}
          </p>
        )}
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (typed.trim()) void save(typed.trim())
        }}
      >
        {item.options.map((o) => (
          <Button key={o} disabled={busy} onClick={() => void save(o)}>
            {o}
          </Button>
        ))}
        <Field
          className="min-w-48 flex-1"
          aria-label={item.name}
          placeholder={item.options.length ? 'Or in your own words' : 'Your answer'}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <Button type="submit" variant="primary" busy={busy} disabled={!typed.trim()}>
          Save
        </Button>
      </form>
      {(item.tick || problem) && (
        <div className="flex flex-wrap items-center gap-3">
          {item.tick && (
            <label className="flex cursor-pointer items-center gap-2 text-ink-2 text-sm">
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => setOn(e.target.checked)}
                className="accent-(--accent)"
              />
              {item.tick.field}
            </label>
          )}
          <Refusal words={problem} />
        </div>
      )}
    </Frame>
  )
}
