// A module's rules as text (step 3's plan, 28 Nov; its terms folded in as lines, 29 Nov): the
// person's lines under the kit's headings, its checks and its terms alike, each heading a group and
// each line said once (the 5 Dec proposal, call 6; Kenil, 6 Dec): its words, and Alpha judges only
// where Alpha judges it. A heading a workflow's step decides by lives in that step's panel and only
// there (StepPanel.tsx); Setup's Rules card holds the rest. A double-click changes a line, + adds
// one under a heading, and ✓ keeps it as it is read, showing it is working until it is back; how
// Alpha read it is said then, at the foot, with Undo, and nowhere else. A kit's newer wording of a
// line the firm changed waits under it, marked new: ✓ takes it in the line's place, ✕ keeps the
// firm's (step 4, call 5). Every change says so at the foot, with Undo.
import type { TextLineView, TextTableView } from '@alpha/core/api'
import { Plus } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Field } from './ui/field.tsx'
import { Group, Item } from './ui/group.tsx'
import { More } from './ui/more.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { SaveCancel, YesNo } from './ui/yes-no.tsx'

export type Heading = TextTableView['headings'][number]

// A module's tables of lines, read again whenever `version` moves.
export function useTexts(module: string | null, version: number) {
  const [tables, setTables] = useState<TextTableView[]>([])
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    if (!module) return
    api
      .get<TextTableView[]>(`/api/modules/${encodeURIComponent(module)}/texts`)
      .then(ok(setTables), fail)
  }, [module, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  return { tables, failed, load }
}

// Setup's Rules card: the headings no workflow's step decides by.
export function Rules({ module, version }: { module: string; version: number }) {
  const { tables, failed, load } = useTexts(module, version)
  const shown = tables.flatMap((t) =>
    t.headings.filter((h) => !h.steps.length).map((h) => ({ t, h })),
  )
  if (!shown.length) return failed ? <Failed words={failed} onRetry={load} /> : null
  return (
    <Part
      title="Rules"
      about="The module’s rules and terms, in your words. Alpha reads each into what the module’s scripts check or use."
    >
      {shown.map(({ t, h }) => (
        <HeadingLines key={`${t.id}/${h.under}`} t={t} h={h} onChange={load} />
      ))}
    </Part>
  )
}

type Editing = { key: string | null; words: string; was: string | null }

// One heading's lines, a group with + Add on its line: Setup's Rules, or an outcome in a step's
// panel, which says under the heading what the outcome does.
export function HeadingLines({
  t,
  h,
  says,
  onChange,
}: {
  t: TextTableView
  h: Heading
  says?: ReactNode // what lines under it do, under the heading (a step's outcome)
  onChange: () => void
}) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const { busy, problem, act } = useAct(onChange)
  const close = () => setEditing(null)
  // kept as it is read; ✓ shows it is working until the line is back
  const keep = (e: Editing) =>
    e.words.trim() &&
    act(async () => {
      const l = await api.post<TextLineView>(`/api/text/${t.id}/keep`, {
        key: e.key,
        under: h.under,
        words: e.words,
      })
      close()
      notify({
        words: keptWords(l),
        undo: () =>
          void (
            e.was === null
              ? api.post(`/api/text/${t.id}/remove`, { key: l.key })
              : api.post(`/api/text/${t.id}/keep`, { key: l.key, under: h.under, words: e.was })
          ).then(onChange),
      })
    })
  const editor = (e: Editing) => (
    <span className="flex w-full items-center gap-1 py-1">
      <Field
        autoFocus
        aria-label={`A line under ${h.under}`}
        value={e.words}
        disabled={busy}
        className="w-full min-w-0 flex-1 text-md"
        onChange={(x) => setEditing({ ...e, words: x.target.value })}
        onKeyDown={(x) => {
          if (x.key === 'Enter') void keep(e)
          if (x.key === 'Escape') close()
        }}
      />
      <SaveCancel busy={busy} onSave={() => void keep(e)} onCancel={close} />
    </span>
  )
  const adding = editing && !editing.key
  return (
    <Group
      title={h.under}
      says={says}
      action={
        <>
          <Refusal words={problem} />
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Add under ${h.under}`}
            onClick={() => setEditing({ key: null, words: '', was: null })}
          >
            <Plus className="size-3.5" />
            Add
          </Button>
        </>
      }
    >
      {(h.lines.length > 0 || adding) && (
        <>
          {h.lines.map((l) =>
            editing?.key === l.key ? (
              <Item key={l.key} title={editor(editing)} />
            ) : (
              <Line
                key={l.key}
                t={t}
                l={l}
                onEdit={() => setEditing({ key: l.key, words: l.words, was: l.words })}
                onChange={onChange}
              />
            ),
          )}
          {adding && <Item title={editor(editing)} />}
        </>
      )}
    </Group>
  )
}

// how Alpha read a line just kept, said once at the foot (Kenil, 6 Dec: an ⓘ on every line only
// said its words again)
export const keptWords = (l: TextLineView): string =>
  !l.read
    ? `Kept; Alpha could not read it into a check: ${l.why}`
    : l.reading
      ? l.held === 'judged'
        ? `Kept. ${l.reading}.`
        : `Kept, read as: ${l.reading}.`
      : 'Kept.'

function Line({
  t,
  l,
  onEdit,
  onChange,
}: {
  t: TextTableView
  l: TextLineView
  onEdit: () => void
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  const [deleting, setDeleting] = useState(false)
  // under it only what needs saying: a line not read, one assumed, a newer wording
  const sub =
    !l.read || l.whose === 'assumed' || l.offered ? (
      <span className="flex flex-col gap-0.5">
        {!l.read && <span className="text-warn">Not read into a check: {l.why}</span>}
        {l.whose === 'assumed' && <span>Assumed</span>}
        {l.offered && <Offered t={t} l={l} onChange={onChange} />}
      </span>
    ) : undefined
  return (
    <Item
      title={
        <>
          <button
            type="button"
            className={cn('rounded-sm text-left', l.whose === 'assumed' && 'text-ink-3')}
            data-tip="Double-click to change it"
            onDoubleClick={onEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'F2') onEdit()
            }}
          >
            {l.words}
          </button>
          {/* the one tag a line wears: where Alpha judges it from each row's own words */}
          {l.held === 'judged' && <Pill>Alpha judges</Pill>}
        </>
      }
      sub={sub}
      actions={
        <>
          <Refusal words={problem} />
          {l.whose === 'assumed' && (
            <Button
              size="sm"
              variant="ghost"
              busy={busy}
              onClick={() => act(() => api.post(`/api/text/${t.id}/yours`, { key: l.key }))}
            >
              Make it yours
            </Button>
          )}
          <More label={`More for “${l.words}”`}>
            {(close) => (
              <DeleteItem
                onClick={() => {
                  close()
                  setDeleting(true)
                }}
              />
            )}
          </More>
          <Confirm
            open={deleting}
            title="Delete this line?"
            yes="Delete"
            busy={busy}
            onClose={() => setDeleting(false)}
            done={{
              words: 'Deleted.',
              undo: () =>
                void api
                  .post(`/api/text/${t.id}/keep`, { key: l.key, under: l.under, words: l.words })
                  .then(onChange),
            }}
            onYes={() =>
              act(() => api.post(`/api/text/${t.id}/remove`, { key: l.key })).then((ok) => {
                setDeleting(false)
                return ok
              })
            }
          >
            “{l.words}” stops being one of {t.name}’s rules.
          </Confirm>
        </>
      }
    />
  )
}

// The kit's newer wording of a line the firm changed, under it, marked new: ✓ takes it, showing it
// is working while the line is read, ✕ keeps the firm's; either way it is not offered again.
function Offered({ t, l, onChange }: { t: TextTableView; l: TextLineView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  const settle = (take: boolean) =>
    act(async () => {
      await api.post(`/api/text/${t.id}/offered`, { key: l.key, take })
      notify({ words: take ? `Took ${l.kit ?? 'its module'}’s wording.` : 'Kept yours.' })
    })
  return (
    <span className="mt-1 flex flex-wrap items-center gap-2 text-ink-2">
      <Pill tone="accent">Newer</Pill>
      <span className="min-w-0 flex-1">
        {l.kit ?? 'Its module'} now says “{l.offered}”
      </span>
      <YesNo
        value={null}
        disabled={busy}
        yes={`Take ${l.kit ?? 'its module'}’s wording`}
        no="Keep yours"
        onChange={(a) => void settle(a === 'yes')}
      />
      <Refusal words={problem} />
    </span>
  )
}
