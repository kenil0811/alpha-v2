// What waits for the person at a workflow's step that asks, as a tab of its module (docs/rules.md,
// W17; ui-rules M10). A review shows one row at a time: what decides it and what was written for it at
// the left, its document at the right with what changed in it marked, and the answers in a bar at
// the foot. A question shows them all, one under another, each asked once with who waits on it.
// Every answer goes through the row's card, as from Home.
import type { AskItemView, AskListView, AskShown } from '@alpha/core/api'
import { useState } from 'react'
import { api } from './api.ts'
import { AskQuestions } from './ask/AskQuestions.tsx'
import { AskReview } from './ask/AskReview.tsx'
import { Failed, useLoad } from './ui/failed.tsx'
import { notify } from './ui/notice.tsx'
import { Waiting } from './ui/waiting.tsx'

export interface AskPlace {
  automation: string
  step: string
  row: string | null // the one to open on, when an address names it
}

export function AskScreen({ place, version }: { place: AskPlace; version: number }) {
  const q = new URLSearchParams({ automation: place.automation, step: place.step })
  const { data, failed, retry } = useLoad<AskListView>(`/api/asks?${q}`, version)
  // an answered row leaves at once, before the core's own list comes again
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  if (failed && !data) return <Failed className="p-7" words={failed} onRetry={retry} />
  if (!data) return <Waiting className="p-7" />
  if (!data.step) return <p className="p-7 text-ink-3">That step is not there any more.</p>
  const items = data.items.filter((i) => !gone.has(i.card))
  const answer = async (item: AskItemView, words: string, said: string) => {
    await api.post(`/api/cards/${item.card}`, { answer: words })
    setGone((g) => new Set([...g, item.card]))
    notify({ words: said })
  }
  return data.step.kind === 'question' ? (
    <AskQuestions items={items} help={data.does.join(' ')} onAnswer={answer} />
  ) : (
    <AskReview items={items} at={place.row} help={data.does.join(' ')} onAnswer={answer} />
  )
}

export type Answering = (item: AskItemView, words: string, said: string) => Promise<void>

export const isField = (s: AskShown): s is Extract<AskShown, { kind: 'field' }> =>
  s.kind === 'field'
