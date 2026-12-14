// A visit (docs/rules.md, A10; ui-rules S13): whoever runs a hosted Alpha, in the space of someone on it.
// The strip over every screen says whose space it is and whether they only look or make changes, and
// takes them back to their own.
import type { VisitView } from '@alpha/core/api'
import { Eye, Pencil } from 'lucide-react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'

// The window read afresh, as whoever it is for now: their own rail, look and conversations.
export const startAgain = () => {
  window.location.hash = '#/'
  window.location.reload()
}

export function VisitStrip({ visit }: { visit: VisitView }) {
  const { busy, problem, act } = useAct()
  const fix = (fixing: boolean) =>
    void act(async () => {
      await api.post('/api/visit', { fixing })
      // the same screen, where what was seen is now to be put right
      window.location.reload()
    })
  const leave = () =>
    void act(async () => {
      await api.post('/api/spaces/leave')
      startAgain()
    })
  const Icon = visit.fixing ? Pencil : Eye
  return (
    <div
      className={cn(
        'flex items-center gap-2 border-line border-b px-6 py-1.5 text-md',
        visit.fixing ? 'bg-warn-soft text-warn' : 'bg-accent-soft text-ink',
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {visit.fixing
          ? `You are making changes in ${visit.person}’s space. They are recorded under your name.`
          : `You are looking at ${visit.person}’s space as they see it. Nothing you press changes it.`}
      </span>
      <Refusal words={problem} />
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => fix(!visit.fixing)}>
        {visit.fixing ? 'Only look' : 'Make changes'}
      </Button>
      <Button size="sm" disabled={busy} onClick={leave}>
        Leave
      </Button>
    </div>
  )
}
