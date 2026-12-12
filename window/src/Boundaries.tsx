// Boundaries: the firm's lines that code holds on every call (the rules doc, call 13; step 2's
// plan, 28 Nov), drawn the same in Settings › Boundaries, a module's Setup, an agent's page and the
// panel of something connected. They stand in three groups by what Alpha does, each said once, in
// words, as its heading (Kenil, 12 Dec: a Never, Ask first or May in front of each was confusing):
// never, asks first, or goes without asking. A line is then what it is about alone ("Send email to
// sam@example.com") with its switch, and in light words under it only a place it is held to. A
// double-click rewrites it (the words go to the Chief of staff, which writes the boundary on a Save
// card for this line), and so does asking it in a chat, which is how one moves to another group; ⋮
// has Details (who made it, how often it was used) and Delete. Lines switched off sit at their group's foot, greyed. One waiting for Save, or
// noticed by Alpha, comes first as its whole sentence, with the tick and the cross. A kit's own line
// says so and has only its switch, on for good in a managed module (L44). Every change says so at
// the foot, with Undo.
import type { RuleView, WaitingRuleView } from '@alpha/core/api'
import { Plus } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Group, Item } from './ui/group.tsx'
import { List } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { NewLine } from './ui/new-line.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { DeleteItem, MenuItem } from './ui/popover.tsx'
import { Renamable } from './ui/rename.tsx'
import { Segmented } from './ui/segmented.tsx'
import { SIDE_SAYS } from './ui/sides.ts'
import { Switch } from './ui/switch.tsx'
import { tipNow } from './ui/tooltip.tsx'
import { YesNo } from './ui/yes-no.tsx'

type Side = RuleView['side']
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
  const asked = waiting.filter(shows).filter((w) => where === 'all' || whereOf(w) === where)
  const noticed = here.filter((r) => r.kind === 'inferred' && !r.offAt)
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
      {adding && (
        <List>
          <NewLine
            label="A new boundary, in your words"
            onKeep={keep}
            onClose={() => setAdding(false)}
          />
        </List>
      )}
      {asked.length > 0 && (
        <Group title="Waiting for you to save">
          {asked.map((w) => (
            <Asked key={w.card} w={w} lines={lines} onChange={load} />
          ))}
        </Group>
      )}
      {noticed.length > 0 && (
        <Group title="Alpha noticed you keep to this">
          {noticed.map((r) => (
            <BoundaryLine key={r.id} r={r} onChange={load} />
          ))}
        </Group>
      )}
      {sided(here).map(([side, rs]) => (
        <Group key={side} title={SIDE_SAYS[side]}>
          {rs.map((r) => (
            <BoundaryLine key={r.id} r={r} here={place} onChange={load} />
          ))}
        </Group>
      ))}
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
export const Sentence = ({ parts }: { parts: RuleView['parts'] }): ReactNode =>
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

// The groups that have lines, the most careful first, those switched off at each one's foot. What
// Alpha noticed stands apart until it is approved.
export function sided(rs: RuleView[]): [Side, RuleView[]][] {
  return (['never', 'ask', 'may'] as Side[]).flatMap((side) => {
    const of = rs.filter((r) => r.side === side && (r.kind !== 'inferred' || r.offAt))
    const here = [...of.filter((r) => !r.offAt), ...of.filter((r) => r.offAt)]
    return here.length ? [[side, here] as [Side, RuleView[]]] : []
  })
}

// What a line says in light words: the places it is held to but the one it is listed on, a kit it
// came with, and when it was switched off.
function lightWords(r: RuleView, here: { module?: string; agent?: string }): string {
  const { on } = r
  return [
    r.agent && r.agent === here.agent ? null : on.agent,
    on.automation,
    r.module && r.module === here.module ? null : on.module,
    on.onItsOwn && 'Only what Alpha does on its own',
    on.person && `Only for ${on.person}`,
    r.kit && `From ${r.kit}`,
    r.offAt && `${r.kind === 'inferred' ? 'Dismissed' : 'Switched off'} ${dayWords(r.offAt)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function BoundaryLine({
  r,
  here = {},
  className,
  onChange,
}: {
  r: RuleView
  here?: { module?: string; agent?: string } // the place it is listed on, which it need not say
  className?: string
  onChange: () => void
}) {
  const noticed = r.kind === 'inferred'
  const rewrite = async (words: string) => {
    await api.post(`/api/rules/${r.id}/words`, { words })
    notify({ words: 'Sent to the Chief of staff: the new boundary waits here for your Save.' })
  }
  // a kit's own line changes only with its kit: its next update would undo a change made here
  const fixed = r.kit
    ? `This line is ${r.kit}’s own: its next update would undo a change. Switch it off and write your own.`
    : null
  const says = <Sentence parts={noticed && !r.offAt ? r.parts : r.act} />
  return (
    <Item
      className={cn(r.offAt && 'opacity-60', className)}
      title={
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
                {says}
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
                {says}
              </span>
            )
          }
        </Renamable>
      }
      sub={lightWords(r, here) || undefined}
      actions={<BoundaryActs r={r} onChange={onChange} details />}
    />
  )
}

// What a person does with a boundary, at the right of its line and of its Details: ⋮ and its switch,
// or the tick and the cross on one Alpha noticed. Asking the Chief of staff changes what it says.
export function BoundaryActs({
  r,
  onChange,
  details,
}: {
  r: RuleView
  onChange?: (() => void) | undefined
  details?: boolean // its line, whose ⋮ opens its Details
}) {
  const { busy, problem, act } = useAct(onChange)
  const [deleting, setDeleting] = useState(false)
  const noticed = r.kind === 'inferred'
  const turn = (on: boolean) =>
    act(async () => {
      await api.post(`/api/rules/${r.id}/${on ? 'on' : 'off'}`)
      if (!on)
        notify({
          words: noticed ? 'Dismissed.' : 'Switched off.',
          undo: () => void api.post(`/api/rules/${r.id}/on`).then(() => onChange?.()),
        })
    })
  const stays = !!r.managed && !r.offAt
  return (
    <>
      <Refusal words={problem} />
      <More label={`More for “${r.words}”`} shown={!details} disabled={!details && !!r.kit}>
        {(close) => (
          <>
            {details && (
              <MenuItem
                onClick={() => {
                  close()
                  openLink(`#/rule/${r.id}`)
                }}
              >
                Details
              </MenuItem>
            )}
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
      <Confirm
        open={deleting}
        title="Delete this boundary?"
        yes="Delete"
        busy={busy}
        onClose={() => setDeleting(false)}
        done={{
          words: 'Deleted.',
          undo: () => void api.post(`/api/rules/${r.id}/back`).then(() => onChange?.()),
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
    <Item
      title={w.words}
      sub={was ? `In place of “${was.words}”` : `Asked ${dayWords(w.askedAt)}`}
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
