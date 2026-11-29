// A card's own words, inside the card itself (Kenil, 29 Nov: never a jump to the chat): the chat
// icon beside its answers opens a box under them. A question takes the words as its answer; any
// other card sends them to Alpha about that card, read in place of its choices (about.yaml), and
// says so at the window's foot.
import type { CardView } from '@alpha/core/api'
import { type ReactNode, useState } from 'react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { notify } from './ui/notice.tsx'
import { Answer } from './ui/question.tsx'
import { Chat, Cross } from './ui/yes-no.tsx'

export interface CardChat {
  icon: ReactNode // beside the card's answers
  box: ReactNode // under them, while open
}

export function useCardChat(
  card: CardView,
  answer: ((words: string) => void) | null, // a question's own answer; none: words go to Alpha
  busy: boolean,
): CardChat {
  const [open, setOpen] = useState(false)
  const sending = useAct()
  const send = (words: string) => {
    if (answer) return answer(words)
    void sending
      .act(() => api.post('/api/say', { words, about: { kind: 'card', card: card.id } }))
      .then((ok) => {
        if (!ok) return
        setOpen(false)
        notify({ words: 'Sent to Alpha with this card.' })
      })
  }
  return {
    icon: <Chat open={open} disabled={busy} onClick={() => setOpen((o) => !o)} />,
    box: open && (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Answer
            autoFocus
            busy={busy || sending.busy}
            placeholder="In your own words"
            onAnswer={send}
          />
          <Cross onClick={() => setOpen(false)} />
        </div>
        <Refusal words={sending.problem} />
      </div>
    ),
  }
}
