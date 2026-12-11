// A build on New module as a flow (step 3b, Kenil, 2 Dec: "make this build interactive, rather than
// giving a huge text... more like a flow"): its stages across the top (Understand, Brief, Build,
// Ready) and one thing on the screen at a time: what the builder looked at in short lines and its
// one question waiting; the brief as short parts, each changed in the person's own words; the
// steps ticking off; Ready with each check and Turn it on. The builder's own words are one click
// away (See the builder's work), never the page. Delete stops it midway, with what it made or not.
import type { BuildView } from '@alpha/core/api'
import { Pencil } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api, listen } from './api.ts'
import { BriefFlows, Flows } from './BuildFlows.tsx'
import { CardBox } from './CardBox.tsx'
import { TaskWork } from './TaskThread.tsx'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button, IconButton } from './ui/button.tsx'
import { DoneTick } from './ui/done-tick.tsx'
import { Fold, FoldMark } from './ui/fold.tsx'
import { List, Row } from './ui/list.tsx'
import { Answer } from './ui/question.tsx'
import { Section } from './ui/section.tsx'
import { Stages } from './ui/stages.tsx'

const STAGES = ['Understand', 'Brief', 'Build', 'Ready']
const AT: Record<BuildView['stage'], number> = {
  understand: 0,
  brief: 1,
  build: 2,
  ready: 3,
  on: 4,
}
const MARK = { passed: '✓', failed: '✗', 'cannot prove': '–' } as const

type BriefRow = NonNullable<BuildView['brief']>['parts'][number]

const noName = () => undefined
// a build's cost so far, in US dollars as Claude prices it
const usd = (n: number) => (n < 10 ? `$${n.toFixed(2)}` : `$${Math.round(n)}`)

export function BuildFlow({ id, version }: { id: string; version: number }) {
  const [b, setB] = useState<BuildView | null>(null)
  const [gone, setGone] = useState(false)
  const [work, setWork] = useState(false)
  const load = useCallback(
    () =>
      api.get<BuildView>(`/api/builds/${id}`).then(
        (v) => setB(v),
        () => setGone(true),
      ),
    [id],
  )
  useEffect(() => {
    if (version >= 0) void load()
  }, [load, version])
  useEffect(
    () =>
      listen((e) => {
        if ((e.type === 'busy' || e.type === 'idle') && e.task === id) void load()
      }),
    [id, load],
  )
  const act = useAct(() => void load())
  const answer = (card: string, words: string) =>
    act.act(() => api.post(`/api/cards/${card}`, { answer: words }))
  if (gone)
    return (
      <div className="mx-auto w-full max-w-stream px-8 py-16 text-ink-2 text-md">
        This build is not here any more. <a href="#/new">Start another</a>
      </div>
    )
  if (!b) return null
  if (work)
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="mx-auto w-full max-w-stream px-8 pt-3">
          <Button size="sm" variant="ghost" onClick={() => setWork(false)}>
            Back to the build
          </Button>
        </div>
        <div className="min-h-0 flex-1">
          <TaskWork id={id} version={version} onName={noName} back={false} />
        </div>
      </div>
    )
  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-stream flex-col gap-6 px-8 py-8">
        <Stages stages={STAGES} at={AT[b.stage]} />
        <div className="flex flex-col gap-1">
          {/* a short title: the module's name once the brief gives one; their words folded under it */}
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="font-serif text-2xl text-ink">{b.name ?? 'Your new module'}</h1>
            {b.spent !== null && (
              <span
                className="shrink-0 text-ink-3 text-sm"
                data-tip="What building it has cost so far, at Claude’s prices"
              >
                {usd(b.spent)} so far
              </span>
            )}
          </div>
          <Fold
            className="text-md"
            summary={<span className="min-w-0 truncate">You asked: {b.words.split('\n')[0]}</span>}
          >
            <p className="mt-2 whitespace-pre-wrap text-ink-2">{b.words}</p>
          </Fold>
        </div>
        {b.working && <Busy className="text-ink-2 text-md">{b.doing ?? WORKING[b.stage]}</Busy>}
        {b.stuck && (
          <div className="flex items-center gap-3 text-md">
            <span className="text-ink-2">The builder stopped before it was done.</span>
            <Button
              size="sm"
              busy={act.busy}
              onClick={() => void act.act(() => api.post(`/api/tasks/${id}/run`))}
            >
              Run again
            </Button>
          </div>
        )}
        {b.stage === 'understand' && <Understand b={b} />}
        {b.card && <CardBox id={b.card.id} card={b.card} />}
        {b.stage === 'brief' && b.brief && (
          <Brief b={b} busy={act.busy} onAnswer={(w) => void answer(b.brief?.card ?? '', w)} />
        )}
        {(b.stage === 'build' || b.stage === 'ready' || b.stage === 'on') && <Steps b={b} />}
        {(b.stage === 'ready' || b.stage === 'on') && b.ready && (
          <Ready b={b} busy={act.busy} onAnswer={(w) => void answer(b.ready?.card ?? '', w)} />
        )}
        {b.stage === 'on' && <On b={b} />}
        <Refusal words={act.problem} />
        <Foot b={b} onWork={() => setWork(true)} onDeleted={() => setGone(true)} />
      </div>
    </div>
  )
}

const WORKING: Record<BuildView['stage'], string> = {
  understand: 'Looking into your work…',
  brief: 'Changing the brief…',
  build: 'Building…',
  ready: 'Changing what you asked…',
  on: 'Finishing…',
}

// Understand: what it looked at, a short line each, and the questions already answered.
function Understand({ b }: { b: BuildView }) {
  if (!b.looked.length && !b.asked.length) return null
  return (
    <div className="flex flex-col gap-3">
      {b.looked.length > 0 && (
        <ul className="flex flex-col gap-1 text-ink-2 text-md">
          {b.looked.map((l) => (
            <li key={l} className="flex items-center gap-2">
              <DoneTick done className="size-3.5 text-good" />
              {l}
            </li>
          ))}
        </ul>
      )}
      {b.asked.length > 0 && (
        <List>
          {b.asked.map((q) => (
            <Row key={q.question} wrap title={q.question} sub={`You said: ${q.answer}`} />
          ))}
        </List>
      )}
    </div>
  )
}

// The brief at a glance (Kenil, 2 Dec: "can't expect the user to be bombarded with so much
// info"): a row for each part, its label and one short line, opening to its few points; a pencil
// to change a part in the person's own words; how we'll know it works as short lines; Build it.
function Brief({
  b,
  busy,
  onAnswer,
}: {
  b: BuildView
  busy: boolean
  onAnswer: (words: string) => void
}) {
  const brief = b.brief
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  if (!brief) return null
  // what it knows before the brief, one line saying where it came from, opening to each
  const from = (f: 'you' | 'found' | 'assumed') => brief.know.filter((k) => k.from === f).length
  const knows = brief.know.length
    ? [
        {
          label: 'What I know',
          line: [
            from('you') && `${from('you')} from you`,
            from('found') && `${from('found')} found`,
            from('assumed') && `${from('assumed')} assumed`,
          ]
            .filter(Boolean)
            .join(', '),
          more: brief.know.map(
            (k) => `${k.what}: ${k.answer} (${k.from === 'you' ? 'you said' : k.from})`,
          ),
        },
      ]
    : []
  const rows = [
    { label: 'The job', line: brief.job, more: [] as string[] },
    ...knows,
    ...brief.parts,
  ] as BriefRow[]
  return (
    <Section
      title="The brief"
      about="What will be made. Nothing is built before you press Build it."
    >
      <List>
        {rows.map((p) => (
          <Row
            key={p.label}
            wrap
            lead={
              <span className="w-28 shrink-0 self-start pt-0.5 text-ink-3 text-sm">{p.label}</span>
            }
            title={
              p.workflows ? (
                <BriefFlows flows={p.workflows} />
              ) : p.more.length ? (
                <button
                  type="button"
                  className="flex items-start gap-1.5 text-left font-normal"
                  onClick={() => setOpen(open === p.label ? null : p.label)}
                >
                  <span className="min-w-0">{p.line}</span>
                  <FoldMark open={open === p.label} className="mt-1 text-ink-3" />
                </button>
              ) : (
                <span className="font-normal">{p.line}</span>
              )
            }
            actions={
              brief.waiting && (
                <IconButton
                  label={`Change ${p.label.toLowerCase()}`}
                  className="opacity-0 focus:opacity-100 group-hover/row:opacity-100"
                  onClick={() => setEditing(p.label)}
                >
                  <Pencil className="size-3.5" />
                </IconButton>
              )
            }
          >
            {open === p.label && (
              <ul className="flex list-disc flex-col gap-1 pr-4 pb-3 pl-40 text-ink-2 text-md">
                {p.more.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
            {editing === p.label && (
              <div className="px-4 pb-3">
                <Answer
                  busy={busy}
                  autoFocus
                  placeholder={`What should change in ${p.label.toLowerCase()}?`}
                  onAnswer={(w) => {
                    setEditing(null)
                    onAnswer(`Change “${p.label}”: ${w}`)
                  }}
                />
              </div>
            )}
          </Row>
        ))}
      </List>
      <h3 className="pt-2 font-semibold text-base text-ink">How we’ll know it works</h3>
      <ul className="flex flex-col gap-1.5 text-ink-2 text-md">
        {brief.checks.map((c) => (
          <li key={c} className="flex items-start gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-3" />
            {c}
          </li>
        ))}
      </ul>
      {brief.waiting && (
        <div className="flex flex-col gap-2 pt-2">
          <div className="flex items-center justify-end">
            <Button
              variant="primary"
              busy={busy}
              disabled={busy}
              onClick={() => onAnswer('Build it')}
            >
              Build it
            </Button>
          </div>
          <Answer busy={busy} onAnswer={onAnswer} placeholder="Or say what to change" />
        </div>
      )}
    </Section>
  )
}

// The build's steps, ticking off as each check passes; the one under way says so.
function Steps({ b }: { b: BuildView }) {
  if (!b.steps.length) return null
  const done = b.steps.filter((s) => s.state === 'done').length
  const list = (
    <List>
      {b.steps.map((s) => (
        <Row
          key={s.id}
          lead={
            <span className="grid size-4 place-items-center">
              {s.state === 'done' ? (
                <DoneTick done className="size-4 text-good" />
              ) : (
                <span className="size-1.5 rounded-full bg-ink-3" />
              )}
            </span>
          }
          title={
            <span className="font-normal">
              {s.state === 'doing' ? <Busy>{s.title}</Busy> : s.title}
            </span>
          }
          className="[&>div]:py-2"
        />
      ))}
    </List>
  )
  // once built, the steps fold to one line, so Ready is what the page shows
  if (b.stage === 'ready' || b.stage === 'on')
    return (
      <Fold
        className="text-md"
        summary={
          <span>
            Built: {done} of {b.steps.length} steps done
          </span>
        }
      >
        <div className="mt-2">{list}</div>
      </Fold>
    )
  return (
    <Section
      title="Building"
      about={`${done} of ${b.steps.length} steps done.${b.draft ? ' It is being built in a draft: nothing in your Alpha changes until you press Turn it on.' : ''}`}
    >
      {list}
    </Section>
  )
}

// Ready: what was not done first, each check with its result, what it needs, and Turn it on.
function Ready({
  b,
  busy,
  onAnswer,
}: {
  b: BuildView
  busy: boolean
  onAnswer: (words: string) => void
}) {
  const r = b.ready
  if (!r) return null
  // at a glance (Kenil, 2 Dec: "again, TMI"): how the checks came out in one line, opening to
  // each; what was not done and what it needs in a line each; Turn it on, with what it starts
  // Amber and red only mean something is wrong (Kenil, 2 Dec): what the real rows show once it is
  // on is no warning, said plainly; a check that failed reaches Ready only with why (rules D17)
  const passed = r.checks.filter((c) => c.result === 'passed').length
  const later = r.checks.filter((c) => c.result === 'cannot prove').length
  const failed = r.checks.length - passed - later
  return (
    <Section
      title="Ready"
      about={`Every check of the brief, and what Turn it on starts.${b.draft ? (r.changes.length ? ' The module is as it was until you press Turn it on.' : ' Nothing of it is in your Alpha until you press Turn it on.') : ''}`}
    >
      <Fold
        className="text-md"
        summary={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {passed > 0 && (
              <span className="flex items-center gap-1.5 text-good">
                <DoneTick done className="size-4" />
                {passed === r.checks.length
                  ? `All ${passed} checks pass`
                  : `${passed} ${passed === 1 ? 'check passes' : 'checks pass'}`}
              </span>
            )}
            {later > 0 && (
              <span className="text-ink-2">
                {later} {later === 1 ? 'shows' : 'show'} on your own rows once it’s on
              </span>
            )}
            {failed > 0 && (
              <span className="text-bad">
                {failed} {failed === 1 ? 'check' : 'checks'} failed
              </span>
            )}
          </span>
        }
      >
        <List className="mt-2">
          {r.checks.map((c) => (
            <Row
              key={c.check}
              wrap
              lead={
                <span
                  className={
                    c.result === 'passed'
                      ? 'text-good'
                      : c.result === 'failed'
                        ? 'text-bad'
                        : 'text-ink-3'
                  }
                >
                  {MARK[c.result]}
                </span>
              }
              title={<span className="font-normal">{c.check}</span>}
              sub={c.how}
            />
          ))}
        </List>
      </Fold>
      {r.notDone && (
        <p className="text-md text-warn">
          <span className="text-ink">Not done: </span>
          {r.notDone}
        </p>
      )}
      {r.needs && (
        <p className="text-ink-2 text-md">
          <span className="text-ink">It needs from you: </span>
          {r.needs}
        </p>
      )}
      {r.changes.length > 0 && (
        <div className="flex flex-col gap-2 text-md">
          <span className="text-ink-3 text-sm">What changes</span>
          <List>
            {r.changes.map((c) => (
              <Row key={c} wrap title={<span className="font-normal">{c}</span>} />
            ))}
          </List>
        </div>
      )}
      {r.kept.length > 0 && (
        <p className="text-ink-2 text-md">
          <span className="text-ink">Stays as it is: </span>
          {r.kept.join(', ')}
        </p>
      )}
      {r.workflows.length > 0 && (
        <div className="flex flex-col gap-2 text-md">
          <span className="text-ink-3 text-sm">By itself, once it is on</span>
          <Flows flows={r.workflows} />
        </div>
      )}
      {r.waiting && (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-end gap-3">
            {/* said only where the workflows above do not: nothing runs, or one waits untried;
                a draft says it is not in their Alpha yet */}
            {!r.workflows.length || r.workflows.some((w) => !w.tried) ? (
              <span className="min-w-0 text-ink-3 text-sm">{r.turnOn}</span>
            ) : (
              b.draft && (
                <span className="min-w-0 text-ink-3 text-sm">
                  {r.changes.length ? 'Brings the change in.' : 'Puts it in your Alpha.'}
                </span>
              )
            )}
            <Button
              variant="primary"
              busy={busy}
              disabled={busy}
              onClick={() => onAnswer('Turn it on')}
            >
              Turn it on
            </Button>
          </div>
          <Answer busy={busy} onAnswer={onAnswer} placeholder="Or say what to change" />
        </div>
      )}
    </Section>
  )
}

// On: what ran when the person turned it on, on their own rows, and the way to the module.
function On({ b }: { b: BuildView }) {
  return (
    <div className="flex flex-col gap-2 text-md">
      <span className="flex items-center gap-1.5 text-good">
        <DoneTick done className="size-4" />
        It’s on.
      </span>
      {b.firstRuns.map((r) => (
        <p key={`${r.name}${r.words}`} className={r.ok ? 'text-ink-2' : 'text-bad'}>
          <span className="text-ink">{r.name}: </span>
          {r.words}
        </p>
      ))}
      <div className="flex flex-wrap gap-3">
        {b.made.map((m) => (
          <a key={m.id} href={`#/module/${m.id}`} className="text-accent hover:underline">
            Open {m.name}
          </a>
        ))}
      </div>
    </div>
  )
}

// See the builder's work, and Delete midway: what it made goes with it only when the person says so.
function Foot({
  b,
  onWork,
  onDeleted,
}: {
  b: BuildView
  onWork: () => void
  onDeleted: () => void
}) {
  const [asking, setAsking] = useState(false)
  const del = useAct()
  const go = (made: 'keep' | 'delete') =>
    void del
      .act(() => api.post(`/api/builds/${b.id}/delete`, { made }))
      .then((ok) => {
        if (!ok) return
        onDeleted()
        window.location.hash = '#/new'
      })
  const names = b.made.map((m) => m.name).join(', ')
  return (
    <div className="flex flex-col gap-3 border-hair border-t pt-4">
      <div className="flex items-center gap-3">
        <Button size="sm" variant="ghost" onClick={onWork}>
          See the builder’s work
        </Button>
        <span className="flex-1" />
        {!asking && b.stage !== 'on' && (
          <Button size="sm" variant="warn" onClick={() => setAsking(true)}>
            Delete this build
          </Button>
        )}
      </div>
      {asking && (
        <div className="flex flex-col gap-2 rounded-md border border-line bg-canvas px-3 py-3 text-md">
          <span className="text-ink">
            {b.made.length
              ? `Delete this build? The builder stops. It has made ${names} so far.`
              : 'Delete this build? The builder stops, and nothing it made is left.'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {b.made.length > 0 ? (
              <>
                <Button size="sm" variant="warn" busy={del.busy} onClick={() => go('delete')}>
                  Delete it and {names}
                </Button>
                <Button size="sm" busy={del.busy} onClick={() => go('keep')}>
                  Delete it, keep {names}
                </Button>
              </>
            ) : (
              <Button size="sm" variant="warn" busy={del.busy} onClick={() => go('keep')}>
                Delete the build
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
              Cancel
            </Button>
          </div>
          <Refusal words={del.problem} />
        </div>
      )}
    </div>
  )
}
