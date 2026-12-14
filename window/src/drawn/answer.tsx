// One answer of a form, for the list of them (Answers.tsx) and the cards of the flow (Questions.tsx): what is
// typed in it and kept, the box of the kind the form takes, the row's own file named, what the site
// keeps said, and a question only the person can answer.
import type { DrawnAnswer, DrawnAnswers } from '@alpha/core/api'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Busy } from '../ui/busy.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { Field, FOCUS, Select } from '../ui/field.tsx'
import { notify } from '../ui/notice.tsx'

// What was typed and is not kept yet, all of it kept before a yes goes.
export function useTyped(table: string) {
  const typed = useRef(new Map<string, { field: string; words: string }>())
  const keep = async () => {
    for (const [row, t] of [...typed.current]) {
      await api.post(`/api/tables/${table}/rows/${row}`, { field: t.field, value: t.words })
      if (typed.current.get(row) === t) typed.current.delete(row)
    }
  }
  return {
    type: (a: DrawnAnswer, words: string) => typed.current.set(a.row, { field: a.field, words }),
    keep,
  }
}
export type Typed = ReturnType<typeof useTyped>

// One answer's words as they stand in its box, kept as they leave it; a default of theirs in one press.
export function useAnswer({
  answer: a,
  view,
  typed,
  at,
  tab,
  onDone,
}: {
  answer: DrawnAnswer
  view: DrawnAnswers
  typed: Typed
  at: string // where an answer is saved as the default
  tab: string
  onDone: () => void
}) {
  const [words, setWords] = useState(a.words)
  const typing = useRef(false)
  const { busy, problem, act } = useAct(onDone)
  // what came in since, while they are not typing in it
  useEffect(() => {
    if (!typing.current) setWords(a.words)
  }, [a.words])
  const type = (w: string) => {
    typing.current = true
    setWords(w)
    typed.type(a, w)
  }
  const put = (w: string) => {
    typing.current = false
    setWords(w)
    typed.type(a, w)
    void act(typed.keep)
  }
  const leave = () => {
    typing.current = false
    // a number typed as people write one goes in as a form takes it
    const bare = isNumber(a) ? words.replace(/(?<=\d)[,\s]+(?=\d)/g, '') : words
    if (bare !== a.words) put(bare)
  }
  return {
    words,
    type,
    put,
    leave,
    busy,
    problem,
    wrong: words === a.words ? a.wrong : null,
    savable: !!view.defaults && !!words.trim() && (a.savable || words.trim() !== a.words.trim()),
    saveDefault: () => {
      typing.current = false
      void act(async () => {
        await typed.keep()
        const out = await api.post<{ words: string }>(at, { tab, answer: a.row })
        notify({ words: out.words })
      })
    },
  }
}
export type Answering = ReturnType<typeof useAnswer>
const isNumber = (a: DrawnAnswer) => a.takes === 'number' || a.takes === 'whole'

// Save as default, under an answer that is not one.
export function SaveDefault({ on, defaults }: { on: Answering; defaults: string | null }) {
  return (
    <button
      type="button"
      disabled={on.busy}
      data-tip={`Every next form that asks this gets it, from ${defaults}`}
      // the box keeps the focus, so leaving it does not swallow the press
      onMouseDown={(e) => e.preventDefault()}
      onClick={on.saveDefault}
      className="text-accent hover:underline disabled:opacity-50"
    >
      {on.busy ? 'Saving' : 'Save as default'}
    </button>
  )
}

// The box an answer stands in, of the kind the form takes. big: a card of its own, its choices to press.
export function AnswerBox({
  answer: a,
  on,
  big = false,
}: {
  answer: DrawnAnswer
  on: Answering
  big?: boolean
}) {
  const { words, type, put, leave, wrong } = on
  if (a.takes === 'choice' && big && a.options.length <= 6)
    return (
      <div className="flex flex-wrap gap-2">
        {a.options.map((o) => (
          <Button
            key={o}
            variant={o === words ? 'primary' : 'default'}
            aria-pressed={o === words}
            disabled={on.busy}
            onClick={() => put(o)}
          >
            {o}
          </Button>
        ))}
      </div>
    )
  if (a.takes === 'choice')
    return (
      <Select
        className="w-full"
        aria-label={a.name}
        value={words}
        disabled={on.busy}
        onChange={(e) => put(e.target.value)}
      >
        {!a.options.includes(words) && <option value={words}>{words || 'Choose one'}</option>}
        {a.options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Select>
    )
  if (isNumber(a) || a.takes === 'date')
    return (
      <Field
        className={cn('w-full', big && 'max-w-72')}
        inputMode={a.takes === 'date' ? 'text' : 'decimal'}
        aria-label={a.name}
        aria-invalid={!!wrong}
        placeholder={a.takes === 'date' ? 'A date' : 'A number'}
        value={words}
        onChange={(e) => type(e.target.value)}
        onBlur={leave}
      />
    )
  return (
    <Words name={a.name} wrong={!!wrong} words={words} big={big} onType={type} onLeave={leave} />
  )
}

const hostOf = (link: string) => {
  try {
    return new URL(link).host.replace(/^www\./, '')
  } catch {
    return 'the site'
  }
}

// The row's own document, the one the person looked at: named, never typed.
export function File({ answer: { file, words } }: { answer: DrawnAnswer }) {
  if (!file) return <span className="text-ink-3 text-md">{words || 'None on it yet'}</span>
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <a href={`#/file/${file.hash}`} className="truncate text-accent text-md hover:underline">
        {file.name}
      </a>
      <span className="text-ink-3 text-sm">
        The one on its {file.kind} tab. Change it there and the new one goes.
      </span>
    </div>
  )
}

// What the site fills in from the person's own profile there: said, with the way to it.
export function Site({ answer: { words, says, link } }: { answer: DrawnAnswer }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {words && <span className="whitespace-pre-wrap text-ink text-md">{words}</span>}
      <span className="text-ink-3 text-sm">
        {says ?? 'The site fills this in from your profile there'}.{' '}
        {link && (
          <a href={link} target="_blank" rel="noreferrer" className="text-accent hover:underline">
            Change it on {hostOf(link)}
          </a>
        )}
      </span>
    </div>
  )
}

// A question nobody but the person can answer: the form's own choices to press or pick, or their
// words, with whether it is kept as their default. Taken in by its workflow, which moves on every
// row that waited on it.
export function Wanted({
  answer: a,
  asks,
  onDone,
}: {
  answer: DrawnAnswer
  asks: NonNullable<DrawnAnswer['asks']>
  onDone: () => void
}) {
  const [words, setWords] = useState('')
  const [given, setGiven] = useState<string | null>(null)
  const [on, setOn] = useState(asks.tick?.on ?? true)
  const { busy, problem, act } = useAct(onDone)
  const options = a.options.length ? a.options : asks.options
  const save = (w: string) =>
    void act(async () => {
      if (asks.tick && on !== asks.tick.on)
        await api.post(`/api/tables/${asks.tick.table}/rows/${asks.tick.row}`, {
          field: asks.tick.field,
          value: on ? 'Yes' : 'No',
        })
      return api.post(`/api/cards/${asks.card}`, { answer: w })
    }).then((ok) => ok && setGiven(w))
  if (given)
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <span className="whitespace-pre-wrap text-ink text-md">{given}</span>
        <Busy className="text-ink-3 text-sm">Alpha is taking it in</Busy>
      </div>
    )
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        const w = words.trim()
        if (w) save(isNumber(a) ? w.replace(/(?<=\d)[,\s]+(?=\d)/g, '') : w)
      }}
    >
      {options.length > 0 && options.length <= 5 ? (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <Button key={o} disabled={busy} onClick={() => save(o)}>
              {o}
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          {options.length ? (
            <Select
              className="flex-1"
              aria-label={a.name}
              value={words}
              onChange={(e) => setWords(e.target.value)}
            >
              <option value="">Choose one</option>
              {options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </Select>
          ) : (
            <Field
              className="flex-1"
              aria-label={a.name}
              inputMode={isNumber(a) ? 'decimal' : 'text'}
              placeholder={isNumber(a) ? 'A number' : a.takes === 'date' ? 'A date' : 'Your answer'}
              value={words}
              onChange={(e) => setWords(e.target.value)}
            />
          )}
          <Button type="submit" variant="primary" busy={busy} disabled={!words.trim()}>
            Save
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {asks.tick && (
          <label className="flex cursor-pointer items-center gap-2 text-ink-2">
            <input
              type="checkbox"
              checked={on}
              onChange={(e) => setOn(e.target.checked)}
              className="accent-(--accent)"
            />
            Save as default
          </label>
        )}
        {asks.also > 0 && (
          <span className="text-ink-3">
            {asks.also === 1 ? 'One other waits' : `${asks.also} others wait`} on it too
          </span>
        )}
        <Refusal words={problem} />
      </div>
    </form>
  )
}

// The person's words, in a box as tall as they are.
function Words({
  name,
  wrong,
  words,
  big,
  onType,
  onLeave,
}: {
  name: string
  wrong: boolean
  words: string
  big: boolean
  onType: (words: string) => void
  onLeave: () => void
}) {
  const box = useRef<HTMLTextAreaElement>(null)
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
    <textarea
      ref={box}
      rows={1}
      aria-label={name}
      aria-invalid={wrong}
      value={words}
      placeholder="Left empty"
      onChange={(e) => onType(e.target.value)}
      onBlur={onLeave}
      className={cn(
        'w-full resize-none overflow-hidden rounded-md border border-line bg-surface text-ink placeholder:text-ink-3',
        big ? 'px-3 py-2 text-base' : 'px-2.5 py-1 text-md',
        FOCUS,
      )}
    />
  )
}
