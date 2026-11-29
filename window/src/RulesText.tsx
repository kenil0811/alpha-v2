// A module's rules as text and its settings as sentences, first on its Setup (step 3's plan, 28
// Nov). Rules: the person's lines under the kit's headings; under each, how Alpha read it into a
// check (or that Alpha judges it on its own) and what the module's script last found. A
// double-click changes a line, + adds one under a heading, and ✓ keeps it as it is read, showing
// it is working until it is back. Settings: the kit's sentence with each value in place, a click
// to change one. A kit's newer wording of a line the firm changed waits under it, marked new: ✓
// takes it in the line's place, ✕ keeps the firm's (step 4, call 5). Every change says so at the
// foot, with Undo.
import type { TextLineView, TextTableView } from '@alpha/core/api'
import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button, IconButton } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { Field } from './ui/field.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { MenuItem } from './ui/popover.tsx'
import { SaveCancel, YesNo } from './ui/yes-no.tsx'

export function RulesAndSettings({ module, version }: { module: string; version: number }) {
  const [tables, setTables] = useState<TextTableView[]>([])
  const load = useCallback(() => {
    api
      .get<TextTableView[]>(`/api/modules/${encodeURIComponent(module)}/texts`)
      .then(setTables, () => setTables([]))
  }, [module])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  return (
    <>
      {tables.map((t) =>
        t.kind === 'rules' ? (
          <RulesPart key={t.id} t={t} onChange={load} />
        ) : (
          <SettingsPart key={t.id} t={t} onChange={load} />
        ),
      )}
    </>
  )
}

type Editing = { key: string | null; under: string; words: string; was: string | null }

function RulesPart({ t, onChange }: { t: TextTableView; onChange: () => void }) {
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
    <Part title={t.name} about={t.about ?? `The rules of ${t.name}, in your words.`}>
      <Refusal words={problem} />
      {t.headings.map((h) => (
        <section key={h.under} className="flex flex-col gap-1">
          <h3 className="flex h-8 items-center justify-between font-medium text-ink text-md">
            {h.under}
            <IconButton
              label={`Add a line under ${h.under}`}
              onClick={() => setEditing({ key: null, under: h.under, words: '', was: null })}
            >
              <Plus className="size-4" />
            </IconButton>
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
    </Part>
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
            [l.reading, l.found ?? 'not measured yet', l.whose === 'assumed' ? 'assumed' : null]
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
          <More label="More">
            {(close) => (
              <MenuItem
                danger
                onClick={() => {
                  close()
                  setDeleting(true)
                }}
              >
                Delete
              </MenuItem>
            )}
          </More>
          <Confirm
            open={deleting}
            title="Delete this line?"
            yes="Delete it"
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
            “{l.words}” stops being one of {t.name}'s rules.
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
      notify({ words: take ? `Took ${l.kit ?? 'its module'}'s wording.` : 'Kept yours.' })
    })
  return (
    <span className="mt-1 flex flex-wrap items-center gap-2 text-ink-2">
      <Pill tone="accent">New</Pill>
      <span className="min-w-0 flex-1">
        {l.kit ?? 'Its module'} now says “{l.offered}”
      </span>
      <YesNo
        value={null}
        disabled={busy}
        yes={`Take ${l.kit ?? 'its module'}'s wording`}
        no="Keep yours"
        onChange={(a) => void settle(a === 'yes')}
      />
      <Refusal words={problem} />
    </span>
  )
}

// The kit's sentence, each value in place: a click changes one, kept at once with Undo.
function SettingsPart({ t, onChange }: { t: TextTableView; onChange: () => void }) {
  const [editing, setEditing] = useState<{ key: string; value: string; was: unknown } | null>(null)
  const { busy, problem, act } = useAct(onChange)
  const typed = (v: string) => (v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : v)
  const close = () => setEditing(null)
  const keep = (e: { key: string; value: string; was: unknown }) =>
    act(async () => {
      await api.post(`/api/text/${t.id}/setting`, { key: e.key, value: typed(e.value) })
      close()
      notify({
        words: 'Changed.',
        undo: () =>
          void api.post(`/api/text/${t.id}/setting`, { key: e.key, value: e.was }).then(onChange),
      })
    })
  return (
    <Part
      title={t.name}
      about={t.about ?? `${t.name}, as one sentence; click a value to change it.`}
    >
      <Refusal words={problem} />
      <p className="text-ink text-md leading-relaxed">
        {(t.sentence ?? []).map((p, i) =>
          p.key ? (
            editing?.key === p.key ? (
              <span key={p.key} className="inline-flex items-center gap-1">
                <Field
                  autoFocus
                  aria-label={`Change ${p.key}`}
                  value={editing.value}
                  disabled={busy}
                  className="w-24 text-md"
                  onChange={(x) => setEditing({ ...editing, value: x.target.value })}
                  onKeyDown={(x) => {
                    if (x.key === 'Enter') void keep(editing)
                    if (x.key === 'Escape') close()
                  }}
                />
                <SaveCancel busy={busy} onSave={() => void keep(editing)} onCancel={close} />
              </span>
            ) : (
              <button
                key={p.key}
                type="button"
                data-tip="Click to change it"
                className="rounded-sm font-medium text-accent hover:bg-hover"
                onClick={() =>
                  setEditing({ key: p.key as string, value: String(p.value ?? ''), was: p.value })
                }
              >
                {p.value ?? '…'}
              </button>
            )
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: the sentence's words, in order
            <span key={i}>{p.text}</span>
          ),
        )}
      </p>
    </Part>
  )
}
