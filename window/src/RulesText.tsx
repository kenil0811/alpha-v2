// A module's rules as text, one Rules part first on its Setup (step 3's plan, 28 Nov; its terms
// folded in as lines, 29 Nov): the person's lines under the kit's headings, its checks and its
// terms alike; under each, how Alpha read it (a check, a term's value, or that Alpha judges it on
// its own) and what the module's script last found. A double-click changes a line, + adds one
// under a heading, and ✓ keeps it as it is read, showing it is working until it is back. A kit's
// newer wording of a line the firm changed waits under it, marked new: ✓ takes it in the line's
// place, ✕ keeps the firm's (step 4, call 5). Every change says so at the foot, with Undo.
import type { TextLineView, TextTableView } from '@alpha/core/api'
import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Field } from './ui/field.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { SaveCancel, YesNo } from './ui/yes-no.tsx'

export function Rules({ module, version }: { module: string; version: number }) {
  const [tables, setTables] = useState<TextTableView[]>([])
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api
      .get<TextTableView[]>(`/api/modules/${encodeURIComponent(module)}/texts`)
      .then(ok(setTables), fail)
  }, [module, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  if (!tables.length) return failed ? <Failed words={failed} onRetry={load} /> : null
  return (
    <Part
      title="Rules"
      about="The module’s rules and terms, in your words. Alpha reads each into what the module’s scripts check or use."
    >
      {tables.map((t) => (
        <TableLines key={t.id} t={t} onChange={load} />
      ))}
    </Part>
  )
}

type Editing = { key: string | null; under: string; words: string; was: string | null }

// One table's lines, under its headings, inside the Rules part.
function TableLines({ t, onChange }: { t: TextTableView; onChange: () => void }) {
  const [editing, setEditing] = useState<Editing | null>(null)
  const { busy, problem, act } = useAct(onChange)
  const close = () => setEditing(null)
  // kept as it is read; ✓ shows it is working until the line is back
  const keep = (e: Editing) =>
    e.words.trim() &&
    act(async () => {
      const l = await api.post<TextLineView>(`/api/text/${t.id}/keep`, {
        key: e.key,
        under: e.under,
        words: e.words,
      })
      close()
      notify({
        words: l.read ? 'Kept.' : `Kept; Alpha could not read it into a check: ${l.why}`,
        undo: () =>
          void (
            e.was === null
              ? api.post(`/api/text/${t.id}/remove`, { key: l.key })
              : api.post(`/api/text/${t.id}/keep`, { key: l.key, under: e.under, words: e.was })
          ).then(onChange),
      })
    })
  const editor = (e: Editing) => (
    <span className="flex items-center gap-1 py-2">
      <Field
        autoFocus
        aria-label={`A line under ${e.under}`}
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
  return (
    <>
      <Refusal words={problem} />
      {t.headings.map((h) => (
        <section key={h.under} className="flex flex-col gap-1">
          <h3 className="flex h-8 items-center justify-between font-medium text-ink text-md">
            {h.under}
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Add under ${h.under}`}
              onClick={() => setEditing({ key: null, under: h.under, words: '', was: null })}
            >
              <Plus className="size-3.5" />
              Add
            </Button>
          </h3>
          <List>
            {h.lines.map((l) =>
              editing?.key === l.key ? (
                <Row key={l.key} wrap title={editor(editing)} />
              ) : (
                <Line
                  key={l.key}
                  t={t}
                  l={l}
                  onEdit={() =>
                    setEditing({ key: l.key, under: l.under, words: l.words, was: l.words })
                  }
                  onChange={onChange}
                />
              ),
            )}
            {editing && !editing.key && editing.under === h.under && (
              <Row wrap title={editor(editing)} />
            )}
          </List>
        </section>
      ))}
    </>
  )
}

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
  return (
    <Row
      wrap
      className={cn(l.whose === 'assumed' && 'text-ink-3')}
      title={
        <button
          type="button"
          className="rounded-sm text-left font-normal"
          data-tip="Double-click to change it"
          onDoubleClick={onEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'F2') onEdit()
          }}
        >
          {l.words}
        </button>
      }
      sub={
        <>
          {l.read ? (
            [
              l.reading,
              l.measured ? (l.found ?? 'not measured yet') : null,
              l.whose === 'assumed' ? 'assumed' : null,
            ]
              .filter(Boolean)
              .join(' · ')
          ) : (
            <span className="text-warn">Not read into a check: {l.why}</span>
          )}
          {l.offered && <Offered t={t} l={l} onChange={onChange} />}
        </>
      }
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
