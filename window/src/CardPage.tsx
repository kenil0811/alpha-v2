// A card on its own page, or beside the page (a Needs you row's click): the card the stream shows,
// a long letter whole. It is
// answered here as there, through the card's own routes, so its gate and "Send it" once are as
// they are. Once answered it says how; a card that is not there says so.
import type { CardView } from '@alpha/core/api'
import { useCallback, useEffect, useState } from 'react'
import { api, wordsOf } from './api.ts'
import { CardBox, GATE } from './CardBox.tsx'
import { Card } from './ui/card.tsx'
import { cn } from './ui/cn.ts'
import { answerWords } from './vocabulary.ts'

export function CardPage({
  id,
  version,
  onName,
}: {
  id: string
  version: number
  onName?: ((name: string) => void) | undefined // beside the page, the panel's title
}) {
  const [card, setCard] = useState<CardView | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const load = useCallback(() => {
    api.get<CardView>(`/api/cards/${id}`).then(
      (c) => {
        setCard(c)
        setProblem(null)
        onName?.(c.words)
      },
      (err) => setProblem(wordsOf(err)),
    )
  }, [id, onName])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  return (
    <div className="h-full overflow-y-auto">
      <div
        className={cn(
          'mx-auto flex max-w-page flex-col gap-4',
          onName ? 'px-4 pt-4 pb-8' : 'px-8 pt-8 pb-12',
        )}
      >
        {problem ? (
          <p className="text-ink-3">{problem}</p>
        ) : !card ? (
          <p className="text-ink-3">Loading…</p>
        ) : card.state === 'waiting' ? (
          <CardBox id={id} card={card} whole />
        ) : (
          // answered, it is the same card, saying with what (R9)
          <Card
            label={card.gate ? (GATE[card.gate] ?? 'Needs you') : 'A question'}
            title={card.words}
            restsOn={card.restsOn}
          >
            <p className="text-ink-3">
              {card.answer ? `Answered: ${answerWords(card.answer)}.` : 'No longer waits for you.'}
            </p>
          </Card>
        )}
      </div>
    </div>
  )
}
