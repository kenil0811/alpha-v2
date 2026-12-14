import type { FieldView, HistoryView, RowView } from '@alpha/core/api'
import { ExternalLink, FileText, PencilLine } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { api, Problem } from '../api.ts'
import { askForNew } from '../ask.ts'
import { fileHref } from '../FileView.tsx'
import { openLink } from '../opened.ts'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { Dot } from '../ui/dot.tsx'
import { Failed, useFailed } from '../ui/failed.tsx'
import { Field } from '../ui/field.tsx'
import { Pill } from '../ui/pill.tsx'
import { SidePanel } from '../ui/side-panel.tsx'
import { SaveCancel } from '../ui/yes-no.tsx'
import { ChoiceSelect } from './ChoiceSelect.tsx'
import { useSources } from './sources.ts'
import { TagPicker } from './Tags.tsx'
import {
  canType,
  EMPTY_WORDS,
  isTags,
  KIND_TONE,
  KIND_WORDS,
  MARK,
  readValue,
  show,
  typedMoney,
  typedOf,
  when,
} from './values.ts'

// The source panel: one value, where it came from, and its history; Update value makes the value
// the person's own word, typed in place with its tick and cross (L13). A value they typed over keeps Alpha's figure beside it, with Reset.
export function SourcePanel({
  tableId,
  table,
  row,
  field,
  rowName,
  names,
  onClose,
}: {
  tableId: string
  table: string // its name, for Add new
  row: RowView
  field: FieldView
  rowName: string
  names: Record<string, string>
  onClose: () => void
}) {
  const value = row.values[field.slug]
  const source = useSources(row).sources[field.slug] // a table's read carries only a cell's
  const text = show(field, value, names)
  const [history, setHistory] = useState<HistoryView[]>([])
  const { failed, ok, fail } = useFailed()
  const [tries, setTries] = useState(0)
  const [correcting, setCorrecting] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const reset = async () => {
    setProblem(null)
    try {
      await api.post(`/api/tables/${tableId}/rows/${row.id}/reset`, { field: field.name })
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'That was not reset.')
    }
  }
  const doubt = row.doubts?.[field.slug] // why the value looks wrong (rules D23)
  const [settling, setSettling] = useState(false)
  const right = async () => {
    setProblem(null)
    setSettling(true)
    try {
      await api.post(`/api/rows/${row.id}/right`, { field: field.name })
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'That was not saved.')
    }
    setSettling(false)
  }
  useEffect(() => {
    void tries
    setCorrecting(false)
    api
      .get<HistoryView[]>(`/api/tables/${tableId}/rows/${row.id}/history?field=${field.slug}`)
      .then(ok(setHistory), fail)
  }, [tableId, row.id, field.slug, row.values[field.slug], tries, ok, fail])
  const open = source?.open
  return (
    <SidePanel title={field.name} onClose={onClose}>
      <div className="flex flex-col gap-3.5 p-4.5">
        <div>
          <div
            className={cn(
              'flex items-start gap-1 text-ink tabular-nums',
              // a figure large; words, a paragraph or more, read as text
              text.length > 60
                ? 'font-sans text-md leading-relaxed'
                : cn('font-medium font-serif', text.length > 18 ? 'text-xl' : 'text-2xl'),
            )}
          >
            <span className={cn('min-w-0 break-words', !text && 'text-ink-3')}>
              {text || EMPTY_WORDS}
            </span>
            {text && source && MARK[source.kind] && (
              <span className="pt-1 font-sans text-ink-3 text-sm">{MARK[source.kind]}</span>
            )}
          </div>
          {rowName && <div className="mt-1 truncate text-ink-3 text-sm">{rowName}</div>}
        </div>
        {doubt && (
          <div className="flex flex-col gap-2 rounded-md border border-line px-3 py-2.5">
            <div className="flex items-baseline gap-2">
              <Dot s="yes" tip="Looks wrong" />
              <span className="flex-1 text-ink text-md">{doubt}</span>
            </div>
            <p data-step className="text-ink-3 text-sm">
              Say it is right, or update the value, for workflows to move this row on.
            </p>
            <div>
              <Button size="sm" busy={settling} onClick={right}>
                It is right
              </Button>
            </div>
            {problem && <div className="text-bad text-sm">{problem}</div>}
          </div>
        )}
        {source ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={KIND_TONE[source.kind]}>{KIND_WORDS[source.kind]}</Pill>
              <span className="text-ink-3 text-sm">{when(source.at)}</span>
            </div>
            <p className="text-ink text-md leading-relaxed">{source.words}</p>
            {source.note && (
              <div className="whitespace-pre-wrap rounded-md bg-sunk px-3 py-2.5 font-mono text-ink text-sm tabular-nums leading-relaxed">
                {source.note}
              </div>
            )}
            {source.beside && (
              <div className="flex flex-col gap-2 rounded-md border border-line px-3 py-2.5">
                <div className="flex items-baseline gap-2">
                  <span className="flex-1 text-ink-2 text-sm">{source.beside.words}</span>
                  <span className="font-medium text-ink tabular-nums">
                    {show(field, source.beside.value, names)}
                  </span>
                </div>
                {source.beside.note && (
                  <div className="whitespace-pre-wrap font-mono text-ink-3 text-sm tabular-nums">
                    {source.beside.note}
                  </div>
                )}
                <div>
                  <Button size="sm" onClick={reset}>
                    {source.beside.reset}
                  </Button>
                </div>
                {problem && <div className="text-bad text-sm">{problem}</div>}
              </div>
            )}
          </>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {open && 'url' in open && (
            <Button size="sm" onClick={() => window.open(open.url, '_blank', 'noreferrer')}>
              <ExternalLink className="size-3.25" />
              Open the page
            </Button>
          )}
          {open && 'file' in open && (
            <Button size="sm" onClick={(e) => openLink(fileHref(open), e)}>
              <FileText className="size-3.25" />
              {open.cell
                ? `See it at ${open.cell}`
                : open.page
                  ? `See it on page ${open.page}`
                  : 'See it in the file'}
            </Button>
          )}
          {canType(field) && !correcting && (
            <Button size="sm" variant="ghost" onClick={() => setCorrecting(true)}>
              <PencilLine className="size-3.25" />
              Update value
            </Button>
          )}
        </div>
        {correcting && (
          <Correct
            tableId={tableId}
            table={table}
            rowId={row.id}
            field={field}
            value={value}
            onDone={() => setCorrecting(false)}
          />
        )}
        {failed && <Failed words={failed} onRetry={() => setTries((t) => t + 1)} />}
        {history.length > 1 && (
          <div>
            <div className="font-semibold text-ink-3 text-sm">History</div>
            <ol className="mt-1.5">
              {history.map((h, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[84px_1fr] gap-x-2.5 gap-y-0.5 border-hair border-t py-2 text-sm"
                >
                  <span className="row-span-2 text-ink-3 tabular-nums">
                    {h.source ? when(h.source.at) : ''}
                  </span>
                  <span className="font-medium text-ink tabular-nums">
                    {show(field, h.value, names)}
                  </span>
                  <span className="text-ink-3">
                    {h.source ? KIND_WORDS[h.source.kind] : ''}
                    {i === 0 ? ' · now' : ''}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </SidePanel>
  )
}

// Update value: the value as the person types it, read for its kind, saved as their word on the
// tick or Enter; the cross or Escape leaves it.
function Correct({
  tableId,
  table,
  rowId,
  field,
  value,
  onDone,
}: {
  tableId: string
  table: string
  rowId: string
  field: FieldView
  value: unknown
  onDone: () => void
}) {
  // money as it is shown ($31,900), read back by readValue as any typed amount is
  const start =
    field.kind === 'money' && value && typeof value === 'object'
      ? typedMoney(value)
      : typedOf(field, value)
  const [typed, setTyped] = useState(start)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async (e?: FormEvent) => {
    e?.preventDefault()
    setProblem(null)
    const t = typed.trim()
    const bare = t.replace(/[^0-9.-]/g, '')
    const amount = /\d/.test(bare) ? Number(bare) : Number.NaN
    const read =
      field.kind === 'money'
        ? {
            amount,
            currency:
              (value && typeof value === 'object' && (value as { currency?: string }).currency) ||
              'USD',
          }
        : field.kind === 'number'
          ? amount
          : t
    if ((field.kind === 'money' || field.kind === 'number') && Number.isNaN(amount)) {
      setProblem('That is not a number.')
      return
    }
    const tags = isTags(field) ? readValue(field, typed) : null
    if (tags && 'problem' in tags) return setProblem(tags.problem)
    setBusy(true)
    try {
      await api.post(`/api/tables/${tableId}/rows/${rowId}`, {
        field: field.name,
        value: tags ? tags.value : read,
      })
      onDone()
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'That was not saved.')
    } finally {
      setBusy(false)
    }
  }
  const pair = <SaveCancel onSave={() => void save()} onCancel={onDone} busy={busy} />
  return (
    <form
      onSubmit={save}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onDone()
      }}
      className="flex flex-col gap-2"
    >
      {isTags(field) ? (
        <>
          <TagPicker field={field} typed={typed} onTyped={setTyped} />
          <span className="self-end">{pair}</span>
        </>
      ) : (
        <span className="flex items-center gap-1.5">
          {field.kind === 'choice' ? (
            <ChoiceSelect
              of={field}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-label={field.name}
              className="min-w-0 flex-1"
              adds={{
                what: 'choice',
                send: (w) => askForNew({ table: table, field: field.name }, w),
              }}
            >
              {field.choices.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </ChoiceSelect>
          ) : (
            <Field
              autoFocus
              value={typed}
              aria-label={field.name}
              type={field.kind === 'date' ? 'date' : 'text'}
              onChange={(e) => setTyped(e.target.value)}
              className="min-w-0 flex-1"
            />
          )}
          {pair}
        </span>
      )}
      {problem && <div className="text-bad text-sm">{problem}</div>}
    </form>
  )
}
