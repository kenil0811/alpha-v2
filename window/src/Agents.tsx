// The firm's agents: Agents lists them with the Chief of staff first, and an agent's page shows
// what it is, its memories and its skills. An agent is made and changed in a
// conversation with the Chief of staff, so nothing here is a form to fill in.
import type { AgentDetail, AgentView, MemoryView, Stream } from '@alpha/core/api'
import { Bot, Check, MessageSquare } from 'lucide-react'
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { AgentAutomations } from './AgentAutomations.tsx'
import { AgentInstructions } from './AgentInstructions.tsx'
import { api, isGone } from './api.ts'
import { Boundaries } from './Boundaries.tsx'
import { useLayout } from './layout.ts'
import { shownScreens } from './plugin/screens.ts'
import { Record } from './Record.tsx'
import { MODEL_NAMES } from './Usage.tsx'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Confirm } from './ui/dialog.tsx'
import { Failed, Gone, useFailed } from './ui/failed.tsx'
import { Info } from './ui/info.tsx'
import { More } from './ui/more.tsx'
import { Pill } from './ui/pill.tsx'
import { DeleteItem, MenuItem, Popover } from './ui/popover.tsx'
import { ShortList } from './ui/shortlist.tsx'
import { StateDot } from './ui/state-card.tsx'
import { Waiting } from './ui/waiting.tsx'

export const CHIEF = 'chief'

// The agents in the order every list shows them: the Chief of staff, then Alpha's own, then each
// kit's by its name, then those made here.
export function useAgents(version: number): AgentView[] {
  const [agents, setAgents] = useState<AgentView[]>([])
  useEffect(() => {
    if (version >= 0)
      api.get<AgentView[]>('/api/agents').then(
        (all) => setAgents(inOrder(all)),
        () => undefined,
      )
  }, [version])
  return agents
}

const GROUP = { alpha: 0, kit: 1, here: 2 } as const
function inOrder(all: AgentView[]): AgentView[] {
  const rank = (a: AgentView) => (a.chief ? -1 : GROUP[a.from.kind])
  return [...all].sort(
    (a, b) => rank(a) - rank(b) || (a.from.name ?? '').localeCompare(b.from.name ?? ''),
  )
}

// The model an agent runs on, by its name: the owner changes it here.
export function ModelPicker({ agent }: { agent: Pick<AgentView, 'id' | 'model'> }) {
  const choosing = useAct()
  const [choices, setChoices] = useState<{ models: string[]; canChange: boolean } | null>(null)
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    api
      .get<{ models: string[]; canChange: boolean }>('/api/models')
      .then(setChoices, () => undefined)
  }, [])
  const name = MODEL_NAMES[agent.model] ?? agent.model
  if (!choices?.canChange) return <span className="text-ink-3 text-sm">{name}</span>
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-haspopup="menu"
        aria-label={`Model: ${name}`}
        aria-expanded={open}
        aria-busy={choosing.busy || undefined}
        disabled={choosing.busy}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md px-1.5 py-0.5 text-ink-3 text-sm hover:bg-hover hover:text-ink"
      >
        {name}
      </button>
      <Popover
        anchor={anchor as RefObject<HTMLElement | null>}
        open={open}
        onClose={() => setOpen(false)}
      >
        {choices.models.map((m) => (
          <MenuItem
            key={m}
            onClick={() => {
              setOpen(false)
              void choosing.act(() => api.post(`/api/agents/${agent.id}/model`, { model: m }))
            }}
          >
            {m === agent.model && <Check className="size-3.5 text-ink-3" />}
            {MODEL_NAMES[m] ?? m}
          </MenuItem>
        ))}
      </Popover>
      <Refusal words={choosing.problem} />
    </>
  )
}

// The agents down the left of the conversation, the Chief of staff first.
export function AgentRail({
  agents,
  chosen,
  onPick,
  stream,
}: {
  agents: AgentView[]
  chosen: string
  onPick: (id: string) => void
  stream: Stream | null // the cards from each agent that wait on the person, and which failed
}) {
  return (
    <nav
      aria-label="Agents"
      className="flex w-56 shrink-0 flex-col gap-0.5 border-hair border-r p-2.5"
    >
      {/* how an agent is made, in its ⓘ: there is no Add until Kenil asks for one (U55) */}
      <div className="flex items-center gap-1.5 px-2.5 pb-1 text-ink-3 text-sm">
        Agents
        <Info help="To make an agent, ask the Chief of staff in its chat: say what the agent is for and what it may do, and it writes the agent with you." />
      </div>
      {agents.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-current={a.id === chosen}
          onClick={() => onPick(a.id)}
          className={
            a.id === chosen
              ? 'flex flex-col rounded-md bg-accent-soft px-2.5 py-1.75 text-left'
              : 'flex flex-col rounded-md px-2.5 py-1.75 text-left hover:bg-hover'
          }
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-medium text-ink text-md">
              {a.name}
              {!a.chief && a.from.kind !== 'here' && (
                <span className="font-normal text-ink-3 text-sm"> · {a.from.name}</span>
              )}
            </span>
            <AgentMark id={a.id} stream={stream} />
          </span>
          <span className="truncate text-ink-3 text-sm">{a.title}</span>
        </button>
      ))}
    </nav>
  )
}

// An agent's one mark in the list (ui-rules A11): the cards from it waiting on the person, else
// Failed when something of its failed since they last opened its chat; nothing otherwise.
function AgentMark({ id, stream }: { id: string; stream: Stream | null }) {
  const waiting = stream?.cards.filter((c) => c.agent === id).length ?? 0
  // the number alone in the waiting colour; a screen reader hears what it counts
  if (waiting)
    return (
      <Pill tone="warn">
        {waiting}
        <span className="sr-only"> waiting for you</span>
      </Pill>
    )
  if (stream?.failed.includes(id)) return <StateDot state="bad" says="Failed" />
  return null
}

// The chosen agent's name in the head of the assistant, opening the list of agents.
export function AgentPicker({
  agents,
  chosen,
  onPick,
}: {
  agents: AgentView[]
  chosen: string
  onPick: (id: string) => void
}) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const name = agents.find((a) => a.id === chosen)?.name ?? 'Chief of staff'
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md px-1.5 py-0.5 font-medium text-ink hover:bg-hover"
      >
        {name}
      </button>
      <Popover
        anchor={anchor as RefObject<HTMLElement | null>}
        open={open}
        onClose={() => setOpen(false)}
      >
        {agents.map((a) => (
          <MenuItem
            key={a.id}
            onClick={() => {
              setOpen(false)
              onPick(a.id)
            }}
          >
            <Bot className="size-3.5 text-ink-3" />
            {a.name}
          </MenuItem>
        ))}
      </Popover>
    </>
  )
}

export function AgentPage({
  id,
  version,
  onName,
  inAgents = false,
}: {
  id: string
  version: number
  onName: (name: string) => void
  inAgents?: boolean // Agents › Setup: Chat is one click away, and a deleted agent stays there
}) {
  const [a, setA] = useState<AgentDetail | null | undefined>(undefined)
  const gone = useRef(false) // deleted just now: nothing left to load
  // the core's refusal says it is not there; a core not answering is Failed, with Retry
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    if (gone.current) return
    api.get<AgentDetail>(`/api/agents/${id}`).then(
      ok((d: AgentDetail) => {
        setA(d)
        onName(d.name)
      }),
      (e) => (isGone(e) ? setA(null) : fail(e)),
    )
  }, [id, onName, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const { change } = useLayout()
  const [asking, setAsking] = useState(false)
  const { busy, problem, act } = useAct(load)
  if (a === undefined)
    return failed ? <Failed className="p-6" words={failed} onRetry={load} /> : <Waiting />
  if (a === null)
    return <Gone what="This agent" back={{ label: 'Agents', href: '#/conversation' }} />
  return (
    <Record kind={a.chief ? 'Runs the team' : `Agent · ${a.title}`}>
      {/* its ⋮ beside its name, as a module's and a row's are */}
      <div className="flex items-center gap-1.5">
        <h1 className="font-serif text-2xl text-ink">{a.name}</h1>
        {!a.chief && (
          <More label={`More for ${a.name}`} shown>
            {(close) => (
              <DeleteItem
                onClick={() => {
                  close()
                  setAsking(true)
                }}
              />
            )}
          </More>
        )}
      </div>
      {!a.chief && a.from.kind !== 'here' && (
        <p className="text-ink-3 text-sm">From {a.from.label}</p>
      )}
      <p className="text-ink-2 text-md">{a.description}</p>
      <div className="flex flex-wrap items-center gap-2">
        {!inAgents && (
          <Button
            size="sm"
            onClick={() => {
              change({ agent: a.id })
              window.location.hash = '#/conversation'
            }}
          >
            <MessageSquare className="size-3.5" />
            Open conversation
          </Button>
        )}
        {/* a part of its own from the plugin whose kit carries this agent (ui-rules O3) */}
        {a.from.kind === 'kit' &&
          shownScreens().map((s) => s.agent?.name === a.name && <s.agent.Part key={s.name} />)}
        <ModelPicker agent={a} />
        <Refusal words={problem} />
      </div>
      {!a.chief && <AgentInstructions a={a} version={version} onChange={load} />}
      <Memories id={a.id} memories={a.memories} onChange={load} />
      <AgentAutomations
        agent={a.id}
        routines={a.routines}
        wokenBy={a.wokenBy}
        onChange={load}
        from={a.chief || a.from.kind === 'here' ? null : a.from.name}
      />
      <Sites id={a.id} sites={a.sites} onChange={load} />
      {a.tasks.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h2 className="font-medium font-serif text-ink text-xl">Tasks</h2>
          {a.tasks.map((t) => (
            <a key={t.id} href={`#/tasks/${t.id}`} className="flex items-center gap-3 text-md">
              <span className="min-w-0 flex-1 truncate text-ink hover:underline">{t.title}</span>
              <span className="shrink-0 text-ink-3 text-sm">{t.state}</span>
            </a>
          ))}
        </section>
      )}
      {a.skills.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h2 className="flex items-center gap-1.5 font-medium font-serif text-ink text-xl">
            Skills
            {!a.chief && a.from.kind !== 'here' && (
              <Info help={`They change with ${a.from.name}.`} />
            )}
          </h2>
          <ul className="flex flex-col">
            {a.skills.map((s) => (
              <li key={s.name} className="border-hair border-t py-1.5 text-md first:border-t-0">
                <span className="text-ink">{s.name}</span>
                <span className="text-ink-3"> · {s.description}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Boundaries
        version={version}
        shows={(r) => r.agent === a.id}
        place={{ agent: a.id }}
        about={`What ${a.name} never does, asks you before, or may do without asking, held in code on every call.`}
        forEveryone
      />
      {asking && (
        <Confirm
          open
          title={`Delete ${a.name}?`}
          yes="Delete"
          busy={busy}
          done={{
            words: `${a.name} is deleted. Its conversations are in`,
            where: { label: 'Logs', href: '#/settings/logs' },
          }}
          onClose={() => setAsking(false)}
          onYes={() => {
            setAsking(false)
            return act(async () => {
              await api.post(`/api/agents/${a.id}/remove`)
              gone.current = true
              // on Agents the list goes back to the Chief of staff by itself
              if (!inAgents) window.location.hash = '#/conversation'
            })
          }}
        >
          Its memory and files go with it. Its conversations stay in Logs.
        </Confirm>
      )}
    </Record>
  )
}

// The sites it opens with no card, each with Delete: a yes that lasts is easy to take back.
function Sites({ id, sites, onChange }: { id: string; sites: string[]; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  if (!sites.length) return null
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="flex items-center gap-1.5 font-medium font-serif text-ink text-xl">
        Sites
        <Info help="It opens these without asking you, and its automations reach them too." />
      </h2>
      <Refusal words={problem} />
      <ul className="flex flex-col">
        {sites.map((host) => (
          <li
            key={host}
            className="group/row flex items-center gap-2 border-hair border-t py-1.5 text-md first:border-t-0"
          >
            <span className="min-w-0 flex-1 truncate text-ink">{host}</span>
            <More label={`More for ${host}`} disabled={busy}>
              {(close) => (
                <DeleteItem
                  onClick={() => {
                    close()
                    void act(() => api.post(`/api/agents/${id}/sites/remove`, { host }))
                  }}
                />
              )}
            </More>
          </li>
        ))}
      </ul>
    </section>
  )
}

// The agent's memory as the one short list (ui-rules R8): Add on the heading, a double-click edits a
// line with the tick and the cross, ⋮ › Delete asks first; Always read and Everyone at its right.
function Memories({
  id,
  memories,
  onChange,
}: {
  id: string
  memories: MemoryView[]
  onChange: () => void
}) {
  const { problem, act } = useAct(onChange)
  return (
    <>
      <ShortList
        title="Memory"
        items={memories}
        keyOf={(m) => m.id}
        wordsOf={(m) => m.text}
        addLabel="Add a memory"
        onAdd={(text) => api.post(`/api/agents/${id}/memories`, { text }).then(onChange)}
        onEdit={(m, text) => api.post(`/api/memories/${m.id}`, { text }).then(onChange)}
        controlsOf={(m) => (
          <>
            {m.firm && <span className="text-ink-3 text-sm">Everyone</span>}
            <button
              type="button"
              aria-pressed={m.essential}
              onClick={() =>
                void act(() => api.post(`/api/memories/${m.id}`, { essential: !m.essential }))
              }
              data-tip={
                m.essential
                  ? 'Read at the start of every chat'
                  : 'Found when it’s relevant; read it in every chat instead'
              }
              className={m.essential ? 'text-accent text-sm' : 'text-ink-3 text-sm hover:text-ink'}
            >
              Always read
            </button>
          </>
        )}
        remove={{
          done: 'The memory is deleted.',
          run: (m) => api.post(`/api/memories/${m.id}/remove`).then(onChange),
          undo: (m) => void api.post(`/api/memories/${m.id}/back`).then(onChange),
        }}
      />
      <Refusal words={problem} />
    </>
  )
}
