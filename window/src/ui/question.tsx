// A question put to the person, one piece wherever Alpha asks (the window's pieces are shared,
// never made again per screen): a card's question and onboarding's alike. What is asked, its
// detail in words, what it rests on, then its choices or a box for the answer in the person's own
// words. On a card the person's own words go by the chat icon after the choices, its box opening
// in the card, as on every card (L20); onboarding's question, with no chat, keeps the box under them.
import type { DecisionView } from '@alpha/core/api'
import { type ReactNode, useContext, useState } from 'react'
import { AttachButton, AttachedFiles, Attaches, askFor, taking, useAttached } from '../Attach.tsx'
import { dateWords } from '../time.ts'
import { answerWords } from '../vocabulary.ts'
import { Button } from './button.tsx'
import { Actions, Card } from './card.tsx'
import { asList, Choices, UNSURE } from './choices.tsx'
import { Field } from './field.tsx'
import { Words } from './words.tsx'
import { isYesNo, YesNo } from './yes-no.tsx'

export function Question({
  words,
  detail,
  help,
  options = [],
  label = 'A question',
  waits = 'Needs you',
  busy,
  problem,
  onAnswer,
  chat,
  restsOn,
  cannotUndo,
  recommends,
  decision,
  answerAs,
  children,
}: {
  words: string
  detail?: string | null | undefined // in Markdown
  help?: string | null | undefined // its ⓘ beside the question (R10): what answering it does
  options?: string[] // none: an answer in their own words
  label?: string
  waits?: string
  busy: boolean
  problem?: string | null | undefined
  onAnswer: (answer: string) => void
  chat?: { icon: ReactNode; box: ReactNode } | undefined // a card's own words (CardChat.tsx)
  restsOn?: string[] | undefined // what it rests on, in words
  cannotUndo?: string | null | undefined
  recommends?: { answer: string; why: string } | null | undefined // the asker's pick, marked
  decision?: DecisionView | null | undefined // what, amount, owner and by when (rules C2)
  // how it is answered (Kenil, 2 Dec): one of its options, several, a number, a date, a few words
  answerAs?: 'one' | 'several' | 'number' | 'date' | 'text' | null | undefined
  children?: ReactNode
}) {
  const typed = answerAs === 'number' || answerAs === 'date' || answerAs === 'text'
  // long answers, or more than two, are a list to pick from, the recommended one marked on itself
  const listed = !typed && (answerAs === 'several' || asList(options))
  return (
    <Card
      label={decision ? 'A decision' : label}
      waits={waits}
      title={words}
      help={help}
      restsOn={restsOn}
      cannotUndo={cannotUndo}
      recommends={listed ? null : recommends}
      sub={
        decision
          ? `Your Yes gives ${decision.owner} the task, due ${dateWords(`${decision.by}T12:00:00`, 'day')}.`
          : undefined
      }
      chat={options.length > 0 ? chat?.box : undefined}
      problem={problem}
    >
      {decision && <DecisionLines d={decision} />}
      {detail && (
        <div className="rounded-md border border-hair bg-canvas px-3 py-2.5 text-ink text-md">
          <Words text={detail} />
        </div>
      )}
      {children}
      {typed ? (
        <Typed
          as={answerAs}
          busy={busy}
          onAnswer={onAnswer}
          unsure={options.find((o) => o === UNSURE) ?? null}
        />
      ) : listed ? (
        <Choices
          options={options}
          recommends={recommends}
          busy={busy}
          onAnswer={onAnswer}
          own={chat?.icon}
          many={answerAs === 'several'}
        />
      ) : (
        <Actions>
          {isYesNo(options) ? (
            <YesNo
              value={null}
              disabled={busy}
              onChange={(a) => onAnswer(a === 'yes' ? 'Yes' : 'No')}
            />
          ) : (
            options.map((o, i) => (
              <Button
                key={o}
                // the answer the asker recommends is the main one; else the first
                variant={(recommends ? o === recommends.answer : i === 0) ? 'primary' : 'default'}
                disabled={busy}
                onClick={() => onAnswer(o)}
              >
                {answerWords(o)}
              </Button>
            ))
          )}
          {options.length === 0 && <Answer busy={busy} onAnswer={onAnswer} />}
          {options.length > 0 && chat?.icon}
        </Actions>
      )}
      {/* the person's own words always do, besides the offered ones */}
      {options.length > 0 && !chat && !typed && (
        <Answer busy={busy} onAnswer={onAnswer} placeholder="Or answer in your own words" />
      )}
    </Card>
  )
}

// A typed answer: a number, a date or a few words, with Answer, and Not sure, you decide beside.
function Typed({
  as,
  busy,
  onAnswer,
  unsure,
}: {
  as: 'number' | 'date' | 'text'
  busy: boolean
  onAnswer: (answer: string) => void
  unsure: string | null
}) {
  const [value, setValue] = useState('')
  return (
    <form
      className="flex w-full flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) onAnswer(value.trim())
      }}
    >
      <Field
        type={as === 'text' ? 'text' : as}
        className={as === 'text' ? 'min-w-0 flex-1' : 'w-48'}
        value={value}
        aria-label="Your answer"
        placeholder={as === 'number' ? 'A number' : as === 'text' ? 'Your answer' : undefined}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button type="submit" variant="primary" disabled={busy || !value.trim()}>
        Answer
      </Button>
      {unsure && (
        <Button variant="ghost" disabled={busy} onClick={() => onAnswer(unsure)}>
          {unsure}
        </Button>
      )}
    </form>
  )
}

// An answer in the person's own words: a box and Answer, and where what is asked takes files (a
// build), a paperclip.
export function Answer({
  busy,
  onAnswer,
  placeholder = 'Your answer',
  label = 'Answer',
  autoFocus,
}: {
  busy: boolean
  onAnswer: (answer: string) => void
  placeholder?: string
  label?: string // what its button says
  autoFocus?: boolean // opened by a press: the box takes the keyboard at once
}) {
  const [typed, setTyped] = useState('')
  const attaches = useContext(Attaches)
  const attached = useAttached()
  const ready = (!!typed.trim() || attached.files.length > 0) && !attached.busy
  return (
    <form
      className="flex w-full flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onAnswer(askFor(typed.trim() || 'See what I attached.', attached.files))
      }}
      {...(attaches ? taking(attached) : {})}
    >
      <AttachedFiles to={attached} />
      <div className="flex w-full gap-2">
        {attaches && <AttachButton to={attached} small />}
        <Field
          autoFocus={autoFocus}
          className="flex-1"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={placeholder}
        />
        <Button type="submit" variant="primary" disabled={busy || !ready}>
          {label}
        </Button>
      </div>
    </form>
  )
}

// A decision's four facts, the same on every decision card (rules C2).
function DecisionLines({ d }: { d: DecisionView }) {
  const lines: [string, string][] = [
    ['What', d.what],
    ...(d.amount ? ([['Amount', d.amount]] as [string, string][]) : []),
    ['Owner', d.owner],
    ['By', dateWords(`${d.by}T12:00:00`, 'day')],
  ]
  return (
    <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1 rounded-md border border-hair bg-canvas px-3 py-2.5 text-md">
      {lines.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="min-w-0 break-words text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
