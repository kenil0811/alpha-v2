// One teammate asked, in the conversation: Stop while it works, then its answer and evidence behind
// a fold. Out of Conversation.tsx, which holds the stream itself.
import type { Stream } from '@alpha/core/api'
import { ChevronRight } from 'lucide-react'
import { api } from './api.ts'
import type { Asked } from './stream.ts'
import { useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button } from './ui/button.tsx'
import { Words } from './ui/words.tsx'

export function AskLine({
  ask,
  waiting,
}: {
  ask: Asked
  waiting: Stream['waiting'][number] | undefined
}) {
  const stopping = useAct()
  const head = waiting ? ask.words : ask.words.replace(/^Asking /, 'Asked ')
  const said = ask.answer
  const name = ask.direct ? head.replace(/^Asked /, '') : head
  const tag = !said
    ? waiting
      ? null
      : 'Stopped'
    : said.status === 'blocked'
      ? 'Blocked'
      : said.status === 'failed'
        ? 'Failed'
        : said.status === 'stopped'
          ? 'Stopped'
          : null
  const mark = tag && <span className={tag === 'Failed' ? 'text-bad' : 'text-warn'}>{tag}</span>
  if (said && ask.direct && !said.evidence && !said.unblock)
    return (
      <div className="flex items-center gap-1.5 text-ink-3">
        <span>{name}</span>
        {mark}
      </div>
    )
  if (!said)
    return (
      <div className="flex items-center gap-1.5 text-ink-3">
        <span className="min-w-0">
          {head}
          {waiting?.doing ? (
            <Busy className="block">{waiting.doing}</Busy>
          ) : (
            waiting && <Busy className="block">Thinking</Busy>
          )}
        </span>
        {mark}
        {waiting && (
          <span className="ml-auto shrink-0">
            <Button
              size="sm"
              variant="ghost"
              busy={stopping.busy}
              disabled={stopping.busy}
              onClick={() => void stopping.act(() => api.post('/api/stop', { ask: ask.id }))}
            >
              Stop
            </Button>
          </span>
        )}
      </div>
    )
  return (
    <details className="group text-ink-3">
      <summary className="flex cursor-pointer select-none list-none items-center gap-1 hover:text-ink-2">
        <span className="min-w-0 truncate">{name}</span>
        {mark}
        <ChevronRight className="size-3.5 shrink-0 transition-transform group-open:rotate-90" />
      </summary>
      <div className="mt-1.5 ml-2 flex flex-col gap-1.5 border-line border-l pl-3">
        {!ask.direct && (
          <div className="text-ink-2">
            <Words text={said.words} />
          </div>
        )}
        {said.unblock && <div className="text-warn">What would unblock it: {said.unblock}</div>}
        {said.evidence && <div>{said.evidence}</div>}
      </div>
    </details>
  )
}
