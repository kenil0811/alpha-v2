// Boundaries: the firm's lines that code holds on every call (the rules doc, call 13; step 2's
// plan, 28 Nov), one part drawn the same in Settings › Boundaries, a module's Setup and an agent's
// page. A line starts with its side word in its colour (a click picks Never, Ask first or May),
// then its sentence with its names in bold (a double-click rewrites it: the words go to the Chief
// of staff, which writes the boundary on a Save card for this line); under it what holds it, where
// it came from and how often it was used; its switch at the right, and ⋮ for Details and Delete.
// Lines switched off sit at the foot, greyed. One waiting for Save, or noticed by Alpha, shows
// the tick and the cross instead of the switch. A kit's own line says so in its light line and has
// only its switch, on for good in a managed module (L44). Every change says so at the foot, with
// Undo.
import type { RuleView, WaitingRuleView } from '@alpha/core/api'
import { Plus } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { NewLine } from './ui/new-line.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { DeleteItem, MenuItem, Popover } from './ui/popover.tsx'
import { Renamable } from './ui/rename.tsx'
import { Segmented } from './ui/segmented.tsx'
import { SIDE_TONE, SIDE_WORDS } from './ui/sides.ts'
import { Switch } from './ui/switch.tsx'
import { tipNow } from './ui/tooltip.tsx'
import { YesNo } from './ui/yes-no.tsx'

type Side = RuleView['side']
const SIDES: Side[] = ['never', 'ask', 'may']

// What holds each side, as the line says it (the rules doc, call 2).
const HOLDS: Record<Side, string> = {
  never: 'Alpha can’t do this',
  ask: 'Alpha asks you first',
  may: 'Alpha does this without asking',
}

// Where a line holds, for the pills of Settings › Boundaries.
export type Where = 'all' | 'everyone' | 'module' | 'agent' | 'mine'
const whereOf = (r: Pick<RuleView, 'module' | 'agent' | 'user' | 'automation'>): Where =>
  r.user ? 'mine' : r.module ? 'module' : r.agent || r.automation ? 'agent' : 'everyone'

export function useLines(version: number) {
  const [lines, setLines] = useState<RuleView[] | null>(null)
  const [waiting, setWaiting] = useState<WaitingRuleView[]>([])
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api.get<RuleView[]>('/api/rules').then(ok(setLines), fail)
    api.get<WaitingRuleView[]>('/api/rules/waiting').then(setWaiting, fail)
  }, [ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  return { lines, waiting, load, failed }
}

export function Boundaries({
  version,
  shows,
  place,
  about,
  pills,
  forEveryone,
}: {
  version: number
  shows: (r: Pick<RuleView, 'module' | 'agent' | 'user' | 'automation'>) => boolean // this place's lines
  place: { module?: string; agent?: string } // where New's boundary holds; none: everyone
  about: string
  pills?: boolean // Settings › Boundaries: one Where at a time
  forEveryone?: boolean // a module's or an agent's: "and 3 for everyone ›" at the foot
}) {
  const { lines, waiting, load, failed } = useLines(version)
  const [where, setWhere] = useState<Where>('all')
  const [adding, setAdding] = useState(false)
  // a new boundary, as typed: Alpha writes it on a Save card, and it waits in this list
  const keep = async (words: string) => {
    await api.post('/api/say', { words, about: { kind: 'boundary', ...place } })
    notify({ words: 'Sent to Alpha: the boundary waits here for your Save.' })
  }
  if (!lines) return failed ? <Failed words={failed} onRetry={load} /> : null
  const here = lines.filter(shows).filter((r) => where === 'all' || whereOf(r) === where)
  const on = here.filter((r) => !r.offAt)
  const off = here.filter((r) => r.offAt)
  const asked = waiting.filter(shows).filter((w) => where === 'all' || whereOf(w) === where)
  const everyone = lines.filter((r) => whereOf(r) === 'everyone' && !r.offAt).length
  const kinds = new Set(lines.filter(shows).map(whereOf))
  return (
    <Part
      title="Boundaries"
      about={about}
      action={
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus className="size-3.5" />
          Add
        </Button>
      }
    >
      {pills && kinds.size > 1 && (
        <Segmented
          label="Where they hold"
          value={where}
          onChange={setWhere}
          options={(['all', 'everyone', 'module', 'agent', 'mine'] as Where[])
            .filter((w) => w === 'all' || kinds.has(w))
            .map((w) => ({ value: w, label: PILL[w] }))}
        />
      )}
      {(asked.length > 0 || on.length > 0 || off.length > 0 || adding) && (
        <List>
          {adding && (
            <NewLine
              label="A new boundary, in your words"
              onKeep={keep}
              onClose={() => setAdding(false)}
            />
          )}
          {asked.map((w) => (
            <Asked key={w.card} w={w} lines={lines} onChange={load} />
          ))}
          {[...on, ...off].map((r) => (
            <Line key={r.id} r={r} onChange={load} />
          ))}
        </List>
      )}
      {forEveryone && everyone > 0 && (
        <a href="#/settings/boundaries" className="text-ink-2 text-md hover:underline">
          and {everyone} for everyone ›
        </a>
      )}
    </Part>
  )
}

const PILL: Record<Where, string> = {
  all: 'All',
  everyone: 'Everyone',
  module: 'Modules',
  agent: 'Agents',
  mine: 'For you',
}

// The sentence, its names in bold.
const Sentence = ({ parts }: { parts: RuleView['parts'] }): ReactNode =>
  parts.map((p, i) =>
    p.bold ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one sentence, in order
      <b key={i} className="font-medium">
        {p.text}
      </b>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one sentence, in order
      <span key={i}>{p.text}</span>
    ),
  )

// The side word, in its colour; a click picks another, at once, with Undo at the foot.
function SideWord({ r, onChange }: { r: RuleView; onChange: () => void }) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { act } = useAct(onChange)
  const pick = (side: Side) =>
    act(async () => {
      await api.post(`/api/rules/${r.id}/side`, { side })
      notify({
        words: `Now ${SIDE_WORDS[side]}.`,
        undo: () => void api.post(`/api/rules/${r.id}/side`, { side: r.side }).then(onChange),
      })
    })
  const tone = r.offAt || r.kind === 'inferred' ? 'text-ink-3' : SIDE_TONE[r.side]
  return (
    <>
      <button
        ref={anchor}
        type="button"
        data-tip="Pick Never, Ask first or May"
        disabled={r.kind === 'inferred' || r.always || !!r.kit}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn('shrink-0 font-medium hover:underline disabled:no-underline', tone)}
      >
        {SIDE_WORDS[r.side]}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)}>
        {SIDES.map((s) => (
          <MenuItem
            key={s}
            checked={s === r.side}
            onClick={() => {
              setOpen(false)
              if (s !== r.side) pick(s)
            }}
          >
            {SIDE_WORDS[s]}
          </MenuItem>
        ))}
      </Popover>
    </>
  )
}

function Line({ r, onChange }: { r: RuleView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  const [deleting, setDeleting] = useState(false)
  const noticed = r.kind === 'inferred'
  const turn = (on: boolean) =>
    act(async () => {
      await api.post(`/api/rules/${r.id}/${on ? 'on' : 'off'}`)
      if (!on)
        notify({
          words: noticed ? 'Dismissed.' : 'Switched off.',
          undo: () => void api.post(`/api/rules/${r.id}/on`).then(onChange),
        })
    })
  const rewrite = async (words: string) => {
    await api.post(`/api/rules/${r.id}/words`, { words })
    notify({ words: 'Sent to the Chief of staff: the new boundary waits here for your Save.' })
  }
  const by = r.madeBy === 'You' ? 'you' : r.madeBy
  const from = r.kit
    ? `from ${r.kit}`
    : noticed
      ? 'noticed by Alpha'
      : r.always
        ? 'given with Always'
        : `made by ${by}`
  // a kit's own line changes only with its kit: its next update would undo a change made here
  const fixed = r.kit
    ? `This line is ${r.kit}’s own: its next update would undo a change. Switch it off and write your own.`
    : null
  const stays = !!r.managed && !r.offAt
  const used = r.uses ? `used ${r.uses === 1 ? 'once' : `${r.uses} times`}` : 'not used yet'
  return (
    <Row
      wrap
      className={cn(r.offAt && 'opacity-60')}
      title={
        <span className="flex items-baseline gap-1.5 font-normal">
          <SideWord r={r} onChange={onChange} />
          <Renamable name={r.words} rename={noticed || r.always || fixed ? null : rewrite}>
            {(start) =>
              start ? (
                <button
                  type="button"
                  className="rounded-sm text-left"
                  onDoubleClick={start}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'F2') start()
                  }}
                  data-tip="Double-click to rewrite"
                >
                  <Sentence parts={r.parts} />
                </button>
              ) : (
                <span
                  {...(fixed
                    ? {
                        onDoubleClick: (e: { currentTarget: Element }) =>
                          tipNow(e.currentTarget, fixed),
                      }
                    : {})}
                >
                  <Sentence parts={r.parts} />
                </span>
              )
            }
          </Renamable>
        </span>
      }
      sub={[
        noticed ? 'Alpha noticed you keep to this' : HOLDS[r.side],
        from,
        r.offAt
          ? `${noticed ? 'dismissed' : 'switched off'} ${dayWords(r.offAt)}`
          : `${used}, ${r.where.toLowerCase() === 'everyone' ? 'for everyone' : r.where}`,
      ].join(' · ')}
      actions={
        <>
          <Refusal words={problem} />
          {noticed && !r.offAt ? (
            <YesNo
              value={null}
              disabled={busy}
              yes="Make it a boundary"
              no="Dismiss"
              onChange={(a) =>
                a === 'yes' ? act(() => api.post(`/api/rules/${r.id}/approve`)) : turn(false)
              }
            />
          ) : (
            <Switch
              checked={!r.offAt}
              disabled={busy || stays}
              label={r.words}
              named
              tip={stays ? `${r.kit} is managed by ${r.managed}: its own lines stay on` : undefined}
              onChange={turn}
            />
          )}
          <More label={`More for “${r.words}”`}>
            {(close) => (
              <>
                <MenuItem
                  onClick={() => {
                    close()
                    openLink(`#/rule/${r.id}`)
                  }}
                >
                  Details
                </MenuItem>
                {!r.kit && (
                  <DeleteItem
                    onClick={() => {
                      close()
                      setDeleting(true)
                    }}
                  />
                )}
              </>
            )}
          </More>
          <Confirm
            open={deleting}
            title="Delete this boundary?"
            yes="Delete"
            busy={busy}
            onClose={() => setDeleting(false)}
            done={{
              words: 'Deleted.',
              undo: () => void api.post(`/api/rules/${r.id}/back`).then(onChange),
            }}
            onYes={() =>
              act(() => api.post(`/api/rules/${r.id}/remove`)).then((ok) => {
                setDeleting(false)
                return ok
              })
            }
          >
            “{r.words}” stops holding. Undo at the foot brings it back.
          </Confirm>
        </>
      }
    />
  )
}

// A boundary waiting on its Save card: the tick saves it, the cross declines it, both answering the
// card itself. One rewritten on its line says which it takes the place of.
function Asked({
  w,
  lines,
  onChange,
}: {
  w: WaitingRuleView
  lines: RuleView[]
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  const was = w.replaces ? lines.find((r) => r.id === w.replaces) : undefined
  return (
    <Row
      wrap
      className="bg-canvas"
      title={
        <span className="flex items-baseline gap-1.5 font-normal">
          <span className={cn('shrink-0 font-medium', SIDE_TONE[w.side])}>
            {SIDE_WORDS[w.side]}
          </span>
          <span>{w.words}</span>
        </span>
      }
      sub={`Waits for your Save · ${was ? `in place of “${was.words}”` : `asked ${dayWords(w.askedAt)}`}`}
      actions={
        <>
          <Refusal words={problem} />
          <YesNo
            value={null}
            disabled={busy}
            yes="Save"
            no="Decline"
            onChange={(a) =>
              act(() => api.post(`/api/cards/${w.card}`, { answer: a === 'yes' ? w.yes : w.no }))
            }
          />
        </>
      }
    />
  )
}
