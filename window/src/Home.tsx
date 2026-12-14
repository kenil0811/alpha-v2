// Home: the ask box, then its cards: Needs you while something waits (each answered right here),
// For you while the others have tagged you, made a row yours or given you a task (A8),
// Set up Alpha until it is done, today's tasks and the ones just completed, each card only while it
// has something. The date is in the bar (HomeHead), with no greeting. The modules
// are in the rail; the conversation has its own place on the right of every screen.
import type { AgentView, Stream, TasksView } from '@alpha/core/api'
import { ArrowUp } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { AddApp, AppCard, useHomeApps } from './AppCards.tsx'
import { api, Problem } from './api.ts'
import { CardGrid, type GridCard } from './CardGrid.tsx'
import { ForYou, useForYou } from './ForYou.tsx'
import { fromWhom, NeedsYou, waitingOnHome } from './NeedsYou.tsx'
import { shownScreens } from './plugin/screens.ts'
import { ReadLine } from './ReadReport.tsx'
import { StoryCard, useStory } from './story/StoryCard.tsx'
import { TaskList } from './TaskLine.tsx'
import { dateWords } from './time.ts'
import { useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { cn } from './ui/cn.ts'
import { Failed } from './ui/failed.tsx'
import { FOCUS_WITHIN } from './ui/field.tsx'
import { Fold } from './ui/fold.tsx'
import { Group } from './ui/groups.tsx'
import { Speak } from './ui/speak.tsx'

// what a card on Home shows before the rest folds inside it
const FIRST = 5

// The date, at the left of Home's bar: no greeting.
export function HomeHead() {
  const day = dateWords(new Date(), 'long')
  return <h1 className="min-w-0 truncate font-serif text-ink text-lg">{day}</h1>
}

export function Home({
  stream,
  agents,
  onAsked,
}: {
  stream: Stream | null
  agents: AgentView[] // Needs you's faces
  onAsked: () => void // the answer opens on the right
}) {
  const [tasks, setTasks] = useState<TasksView | null>(null)
  const [finished, setFinished] = useState<TasksView | null>(null)
  // a load that failed is said, with Try again, never shown as a quiet day
  const [failed, setFailed] = useState(false)
  const [words, setWords] = useState('')
  const ask = useRef<HTMLInputElement>(null)
  const last = stream?.lastId
  const [story, setStory] = useStory(last)
  const homeApps = useHomeApps(last)
  const [forYou, loadForYou] = useForYou(last)
  const load = useCallback(() => {
    api.get<TasksView>('/api/tasks?list=finished').then(setFinished, () => undefined)
    api.get<TasksView>('/api/tasks?list=today').then(
      (t) => {
        setTasks(t)
        setFailed(false)
      },
      () => setFailed(true),
    )
  }, [])
  // on opening, and at each new journal line, Home looks again
  useEffect(() => {
    void last
    load()
  }, [load, last])
  const clearing = useAct(() => load())

  const from = fromWhom(stream?.cards ?? [], stream?.attention ?? [], agents)
  const waiting = waitingOnHome(stream?.cards ?? []) + (stream?.attention.length ?? 0)

  // a card shows only when it has something: no empty frames
  const grid: GridCard[] = []
  if (waiting > 0)
    grid.push({
      key: 'needs',
      width: '1/2', // wide enough that a question stays within two lines
      node: <NeedsYou from={from} />,
    })
  // what reached this person from the others, while any of it is there to see
  if (forYou?.lines.length)
    grid.push({
      key: 'for-you',
      width: '1/2',
      node: <ForYou view={forYou} onChange={loadForYou} />,
    })
  // Set up Alpha, until the person finishes it or declines
  if (story?.row)
    grid.push({
      key: 'set-up',
      width: '1/4',
      node: <StoryCard story={story} onChange={setStory} />,
    })
  if (failed || (tasks?.lines.length ?? 0) > 0)
    grid.push({
      key: 'tasks',
      width: '1/4',
      node: (
        <Group
          flush
          title="Today’s tasks"
          action={
            <a
              className="text-ink-3 text-xs underline underline-offset-3 hover:text-ink"
              href="#/tasks"
            >
              All tasks
            </a>
          }
        >
          {failed && (
            <div className="p-4">
              <Failed onRetry={load} />
            </div>
          )}
          {/* a card informs: its first five, the rest opening inside it (G1) */}
          {tasks && tasks.lines.length > 0 && (
            <TaskList bare lines={tasks.lines.slice(0, FIRST)} onChange={load} />
          )}
          {tasks && tasks.lines.length > FIRST && (
            <Fold
              className="border-hair border-t px-4 py-2 text-sm"
              summary={`${tasks.lines.length - FIRST} more`}
            >
              <TaskList bare lines={tasks.lines.slice(FIRST)} onChange={load} />
            </Fold>
          )}
        </Group>
      ),
    })
  if (finished?.lines.length)
    grid.push({
      key: 'finished',
      width: '1/4',
      node: (
        <Group
          flush
          title="Recently completed tasks"
          action={
            <button
              type="button"
              className="text-ink-3 text-xs underline underline-offset-3 hover:text-ink disabled:opacity-50"
              disabled={clearing.busy}
              onClick={() => void clearing.act(() => api.post('/api/tasks/clear-completed'))}
            >
              Clear
            </button>
          }
        >
          <TaskList bare lines={finished.lines} onChange={load} />
        </Group>
      ),
    })

  // the apps the person added, square, after Home's own cards (O4)
  for (const a of homeApps.apps.filter((x) => x.on))
    grid.push({
      key: `app:${a.table}`,
      width: '1/6',
      node: <AppCard app={a} onChange={homeApps.load} />,
    })

  return (
    <div className="@container h-full overflow-y-auto">
      <div className="mx-auto flex max-w-page flex-col gap-7 px-8 pt-7 pb-12">
        <AskBox area={ask} words={words} setWords={setWords} onAsked={onAsked} />

        {stream?.settingUp && (
          <p className="text-md">
            <Busy>Setting up {stream.settingUp}</Busy>
          </p>
        )}

        {/* what Alpha has read so far, while a read runs, opening What Alpha read */}
        {!!stream?.reading.length && <ReadLine version={last} />}

        {/* a plugin's row, while something of its waits for the person */}
        {shownScreens().map((s) => s.Waiting && <s.Waiting key={s.name} />)}

        {/* an app's card goes on Home from here, each person's own (O4) */}
        <div className="-mb-4 flex justify-end">
          <AddApp apps={homeApps.apps} onChange={homeApps.load} />
        </div>

        <CardGrid cards={grid} />
      </div>
    </div>
  )
}

// One line to ask Alpha; the answer opens on the right, in the conversation.
function AskBox({
  area,
  words,
  setWords,
  onAsked,
}: {
  area: React.RefObject<HTMLInputElement | null>
  words: string
  setWords: (w: string) => void
  onAsked: () => void
}) {
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const send = async (e: FormEvent) => {
    e.preventDefault()
    const w = words.trim()
    if (!w || busy) return
    setBusy(true)
    setProblem(null)
    try {
      await api.post('/api/say', { words: w })
      setWords('')
      onAsked()
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'That did not reach Alpha.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={send} className="flex flex-col gap-1.5">
      <div
        className={cn(
          'flex items-center gap-2 rounded-xl border border-line bg-surface py-1.5 pr-1.5 pl-4 shadow-pop',
          FOCUS_WITHIN,
        )}
      >
        <input
          data-composer
          ref={area}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          placeholder="Ask Alpha, or tell it what to keep"
          aria-label="Ask Alpha"
          className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3"
        />
        <Speak area={area} words={words} setWords={setWords} onProblem={setProblem} />
        <button
          type="submit"
          aria-label="Send"
          disabled={!words.trim() || busy}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-ink disabled:opacity-35"
        >
          <ArrowUp className="size-4" />
        </button>
      </div>
      {problem && <div className="text-bad text-sm">{problem}</div>}
    </form>
  )
}
