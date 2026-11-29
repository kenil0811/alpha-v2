// A question put to the person, one piece wherever Alpha asks (the window's pieces are shared,
// never made again per screen): a card's question and onboarding's alike. What is asked, its
// detail in words, what it rests on, then its choices or a box for the answer in the person's own
// words. On a card the person's own words go by the chat icon after the choices, its box opening
// in the card, as on every card (L20); onboarding's question, with no chat, keeps the box under them.
import { type ReactNode, useState } from 'react'
import { answerWords } from '../vocabulary.ts'
import { Button } from './button.tsx'
import { Actions, Card } from './card.tsx'
import { Field } from './field.tsx'
import { Info } from './info.tsx'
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
  children?: ReactNode // what it rests on, what cannot be undone
}) {
  return (
    <Card label={label} waits={waits}>
      <div className="flex items-start gap-2 font-medium text-ink text-lg">
        <span className="min-w-0">{words}</span>
        {help && <Info help={help} />}
      </div>
      {detail && (
        <div className="rounded-md border border-hair bg-canvas px-3 py-2.5 text-ink text-md">
          <Words text={detail} />
        </div>
      )}
      {children}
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
              variant={i === 0 ? 'primary' : 'default'}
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
      {options.length > 0 && chat?.box}
      {/* the person's own words always do, besides the offered ones */}
      {options.length > 0 && !chat && (
        <Answer busy={busy} onAnswer={onAnswer} placeholder="Or answer in your own words" />
      )}
      {problem && <div className="text-bad text-sm">{problem}</div>}
    </Card>
  )
}

// An answer in the person's own words: a box and Answer.
export function Answer({
  busy,
  onAnswer,
  placeholder = 'Your answer',
  autoFocus,
}: {
  busy: boolean
  onAnswer: (answer: string) => void
  placeholder?: string
  autoFocus?: boolean // opened by a press: the box takes the keyboard at once
}) {
  const [typed, setTyped] = useState('')
  return (
    <form
      className="flex w-full gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (typed.trim()) onAnswer(typed.trim())
      }}
    >
      <Field
        autoFocus={autoFocus}
        className="flex-1"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={placeholder}
      />
      <Button type="submit" variant="primary" disabled={busy || !typed.trim()}>
        Answer
      </Button>
    </form>
  )
}
