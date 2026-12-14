// New module: a page reached from the rail like opening a module. The bar says New module | Setup
// (Setup is the Module builder's own page). The page asks one warm question; Send hands the words
// to the Module builder as a task, whose work then runs right here in the page's central column,
// the task in the address (#/new/<task>) so leaving and coming back finds the build. Attach files gives
// the builder a specification, a sheet or a picture (Attach.tsx); Import a module takes one sent as a
// file (.alphakit), which installs, or updates, after one pop-up when it is not signed.
import type { TaskLineView, TasksView } from '@alpha/core/api'
import { Send, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AgentPage, CHIEF } from './Agents.tsx'
import { AttachButton, AttachedFiles, askFor, taking, useAttached } from './Attach.tsx'
import { api, Problem } from './api.ts'
import { BuildFlow } from './BuildFlow.tsx'
import { useImportPack } from './ImportPack.tsx'
import { stateWord } from './TaskLine.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { FOCUS } from './ui/field.tsx'
import { List, Row } from './ui/list.tsx'
import { Speak } from './ui/speak.tsx'
import { Tabs } from './ui/tabs.tsx'
import { Tag } from './ui/tag.tsx'

const noName = () => undefined

const BUILD = 'Build a module: '
const STATE: Partial<Record<TaskLineView['state'], string>> = {
  todo: stateWord('todo'),
  doing: stateWord('doing'),
  waiting: stateWord('waiting'),
}

// A build's title is the person's first 60 characters: cut at a word, with an ellipsis.
const clip = (t: string) => (t.length < 59 ? t : `${t.slice(0, t.lastIndexOf(' ')).trim()}…`)

// The builds still under way: open tasks this page made, each one click from its work, saying
// where it stands (the brief waits, building 2 of 5, Ready waits for Turn it on).
export const underWay = (lines: TaskLineView[]) =>
  lines
    .filter((l) => l.title.startsWith(BUILD) && !l.parent && STATE[l.state] && l.build !== 'On')
    .map((l) => ({
      id: l.id,
      what: clip(l.title.slice(BUILD.length)),
      state: l.state,
      stands: l.build ?? STATE[l.state] ?? '',
    }))

// Send gives the Module builder (the Chief of staff once it has gone) a task, which starts at once;
// the page then shows that task's work.
export async function giveBuilder(
  words: string,
  change?: { id: string; name: string; about?: string | undefined },
): Promise<string> {
  const b = await api.get<{ id: string | null }>('/api/agents/builder').catch(() => null)
  // a change to a module that is there: the build sits on that module (Change this module)
  const t = await api.post<{ id: string }>('/api/tasks', {
    title: `${BUILD}${change ? `Change ${change.name}: ` : ''}${words.split('\n')[0]?.slice(0, 60) ?? ''}`,
    // what it is about rides behind the person's words, never in them (L45)
    notes: change
      ? `Change the module ${change.name}${change.about ? `, about ${change.about}` : ''}: ${words}`
      : words,
    owner: { kind: 'alpha', id: b?.id ?? CHIEF },
    ...(change ? { on: { module: change.id } } : {}),
  })
  return t.id
}

// A module built before workflows, made again as them: what it is about, and what is sent when the
// person says no more.
const TIDY = 'making what it does by itself into workflows'
const REBUILD = 'Make it into workflows.'

// What is sent when the person attached a file and said nothing more: the file says it.
const FROM_FILES = (n: number, change: boolean) =>
  `${change ? 'Make the change' : 'Build what'} the ${n === 1 ? 'file I brought in describes' : 'files I brought in describe'}.`

export function NewModule({
  setup,
  task,
  change = null,
  workflow = null,
  step = null,
  tidy = false,
  version,
  onBuild = giveBuilder,
}: {
  setup: boolean
  task: string | null // the build this page started, from the address
  change?: string | null // a module to change (Change this module, in its menu), by id
  workflow?: string | null // the workflow of it the change is about (Change this workflow), by id
  step?: string | null // and the step of it, by name (Ask Alpha to change this step)
  tidy?: boolean // what it does by itself made into workflows (Rebuild it, rules W13)
  version: number
  onBuild?: (
    words: string,
    change?: { id: string; name: string; about?: string | undefined },
  ) => Promise<string> // the task made; the Module builder's by default
}) {
  const [words, setWords] = useState('')
  // the module this page changes, by its name
  const [changing, setChanging] = useState<{ id: string; name: string } | null>(null)
  useEffect(() => {
    if (!change) {
      setChanging(null)
      return
    }
    api.get<{ id: string; name: string }>(`/api/modules/${change}`).then(
      (m) => setChanging({ id: m.id, name: m.name }),
      () => setChanging(null),
    )
  }, [change])
  // the workflow it is about, a tag above the box until ✕ drops it
  const [about, setAbout] = useState<string | null>(null)
  useEffect(() => {
    if (!workflow) {
      setAbout(tidy ? TIDY : null)
      return
    }
    api.get<{ name: string }>(`/api/workflows/${workflow}`).then(
      (w) =>
        setAbout(step ? `the step ${step} of its workflow ${w.name}` : `its workflow ${w.name}`),
      () => setAbout(null),
    )
  }, [workflow, step, tidy])
  const rebuilds = !!changing && about === TIDY
  const [problem, setProblem] = useState<string | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const pick = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const [builder, setBuilder] = useState<string | null>(null)
  useEffect(() => {
    api.get<{ id: string | null }>('/api/agents/builder').then(
      (b) => setBuilder(b.id),
      () => undefined,
    )
  }, [])
  const [builds, setBuilds] = useState<ReturnType<typeof underWay>>([])
  useEffect(() => {
    if (version >= 0)
      api.get<TasksView>('/api/tasks?list=builds').then(
        (v) => setBuilds(underWay(v.lines)),
        () => undefined,
      )
  }, [version])
  const pack = useImportPack((out) =>
    'words' in out ? setSaid(out.words) : setProblem(out.problem),
  )
  // a module sent as a file goes in as one, however it was given; any other file is the builder's
  const attached = useAttached(async (f) => {
    if (!f.name.endsWith('.alphakit')) return false
    await pack.bring(f)
    return true
  })
  const { files } = attached
  const ready = !!words.trim() || files.length > 0 || rebuilds
  const build = async () => {
    setProblem(null)
    try {
      const id = await onBuild(
        // a rebuild needs no more said, nor does a file that says what is wanted
        askFor(words.trim() || (rebuilds ? REBUILD : FROM_FILES(files.length, !!changing)), files),
        changing ? { ...changing, about: about ?? undefined } : undefined,
      )
      window.location.hash = `#/new/${id}`
    } catch (e) {
      setProblem(e instanceof Problem ? e.message : 'That did not go to the Module builder.')
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs
        label="New module"
        tabs={[
          { key: 'new', href: '#/new', label: 'New module', sel: !setup },
          { key: 'setup', href: '#/new/setup', label: 'Setup', sel: setup },
        ]}
      />
      {setup ? (
        builder ? (
          <AgentPage id={builder} version={version} onName={noName} inAgents />
        ) : null
      ) : task ? (
        <div className="min-h-0 flex-1">
          <BuildFlow id={task} version={version} />
        </div>
      ) : (
        // biome-ignore lint/a11y/noStaticElementInteractions: a place to drop; Attach files is the keyboard's way
        <div
          className="mx-auto flex w-full max-w-stream flex-col gap-4 px-8 py-16"
          {...taking(attached)}
        >
          <h1 className="font-serif text-2xl text-ink">
            {changing
              ? `What should change in ${changing.name}?`
              : 'What are you planning to build today?'}
          </h1>
          {changing && about && (
            <Tag drop="Not about this" onDrop={() => setAbout(null)}>
              About {about}
            </Tag>
          )}
          <textarea
            ref={box}
            aria-label={
              changing
                ? `What should change in ${changing.name}?`
                : 'What are you planning to build today?'
            }
            placeholder={
              changing
                ? rebuilds
                  ? 'Anything else that should change, or just Send'
                  : 'Say what should change, or attach a file that does'
                : 'Tell me what it should do, or attach a specification'
            }
            rows={4}
            value={words}
            onChange={(e) => setWords(e.target.value)}
            // Enter sends; Ctrl+Enter (or Shift+Enter) starts a new line (Kenil, 2 Dec)
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.shiftKey) return
              e.preventDefault()
              if (e.ctrlKey || e.metaKey) {
                const box = e.currentTarget
                box.setRangeText('\n', box.selectionStart, box.selectionEnd, 'end')
                setWords(box.value)
              } else if (ready && !attached.busy) void build()
            }}
            className={cn(
              'min-w-0 rounded-xl border border-line bg-surface px-4 py-3 text-base text-ink shadow-pop transition-colors placeholder:text-ink-3',
              FOCUS,
            )}
          />
          <AttachedFiles to={attached} />
          <div className="flex items-center justify-end gap-3">
            <AttachButton to={attached} />
            <span className="mr-auto text-ink-3 text-sm">
              Enter to send, Ctrl+Enter for a new line
            </span>
            {said && <span className="text-ink-2 text-md">{said}</span>}
            {problem && <span className="text-bad text-md">{problem}</span>}
            <Speak area={box} words={words} setWords={setWords} onProblem={setProblem} />
            {!changing && (
              <>
                <Button variant="ghost" onClick={() => pick.current?.click()}>
                  <Upload className="size-4" />
                  Import a module
                </Button>
                <input
                  ref={pick}
                  type="file"
                  accept=".alphakit"
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.length) void attached.bring([...e.target.files])
                    e.target.value = ''
                  }}
                />
              </>
            )}
            <Button
              variant="primary"
              disabled={!ready || attached.busy}
              onClick={() => void build()}
            >
              <Send className="size-4" />
              Send
            </Button>
          </div>
          {builds.length > 0 && (
            <div className="mt-6 flex flex-col gap-1.5">
              <h2 className="text-ink-3 text-sm">Under way</h2>
              <List>
                {builds.map((b) => (
                  <Row
                    key={b.id}
                    className="relative hover:bg-canvas"
                    title={
                      <a href={`#/new/${b.id}`} className="after:absolute after:inset-0">
                        {b.what}
                      </a>
                    }
                    sub={b.stands}
                  />
                ))}
              </List>
            </div>
          )}
          {pack.dialog}
        </div>
      )}
    </div>
  )
}
