// Ask Alpha on one answer (Kenil, 14 Dec): a few ways said in a word, or the person's own words, and the
// answer comes back written again, in its box, theirs to keep or put back. What it was written from is
// the module's (a button of the answer's row that takes words).
import type { RowAsk } from '@alpha/core/api'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Busy } from '../ui/busy.tsx'
import { Button } from '../ui/button.tsx'
import { Field } from '../ui/field.tsx'

const WAYS = ['Shorter', 'Say more', 'Plainer words']

export function AskAlpha({
  row,
  ask,
  empty,
  onWords,
}: {
  row: string
  ask: RowAsk
  empty: boolean // nothing written yet: the first ask is to write it
  onWords: (words: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [words, setWords] = useState('')
  const { busy, problem, act } = useAct()
  const send = (w: string) =>
    void act(async () => {
      const out = await api.post<{ value?: unknown; words: string }>(
        `/api/automations/${ask.automation}/run`,
        { row, words: w },
      )
      if (typeof out.value !== 'string' || !out.value.trim()) throw new Error(out.words)
      onWords(out.value.trim())
      setWords('')
      setOpen(false)
    })
  if (busy) return <Busy className="text-ink-3 text-sm">Alpha is writing it</Busy>
  if (!open)
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => (empty ? send('Write it') : setOpen(true))}>
          <Sparkles className="size-3.5" />
          {ask.label}
        </Button>
        <Refusal words={problem} />
      </span>
    )
  return (
    <form
      className="flex w-full flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (words.trim()) send(words.trim())
      }}
    >
      {WAYS.map((w) => (
        <Button key={w} size="sm" onClick={() => send(w)}>
          {w}
        </Button>
      ))}
      <Field
        autoFocus
        className="min-w-48 flex-1"
        aria-label={ask.box}
        placeholder={ask.box}
        value={words}
        onChange={(e) => setWords(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      />
      <Button size="sm" type="submit" variant="primary" disabled={!words.trim()}>
        Ask
      </Button>
      <Refusal words={problem} />
    </form>
  )
}
