// A module's page: its file in a sandboxed frame that can reach nothing but this
// window. The window answers the page's questions from the core (its module's rows, read-only),
// sends it the window's look, sizes the frame to it, opens what the page asks to open, and prints
// it to a PDF with the page's choices. A value the page drew from one row's field is edited in
// place by the window's own editor, drawn over it: the page only says where it is.
import type {
  FieldView,
  ModuleView,
  PageSummary,
  RowView,
  TableView as TableData,
} from '@alpha/core/api'
import { Download } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useAgents } from './Agents.tsx'
import { api, Problem, wordsOf } from './api.ts'
import { openLink } from './opened.ts'
import { EditCell } from './table/EditCell.tsx'
import { SourcePanel } from './table/SourcePanel.tsx'
import { canEdit, show, whyFixed } from './table/values.ts'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { SaveCancel } from './ui/yes-no.tsx'

// the window's look, handed to the page as its variables
const LOOK = [
  '--canvas',
  '--surface',
  '--sunk',
  '--hover',
  '--ink',
  '--ink-2',
  '--ink-3',
  '--line',
  '--hair',
  '--accent',
  '--accent-soft',
  '--accent-line',
  '--good',
  '--good-soft',
  '--warn',
  '--warn-soft',
  '--bad',
  '--bad-soft',
  // a chart's series (G3)
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `--opt-${i}`),
]

function look() {
  const style = getComputedStyle(document.documentElement)
  const vars = Object.fromEntries(LOOK.map((v) => [v, style.getPropertyValue(v).trim()]))
  return { vars, dark: style.colorScheme === 'dark' }
}

// What a page may ask the window to open: some of a table's rows, or one row (and its field's
// source).
type Target = { table?: string; rows?: string[]; row?: string; field?: string; tab?: string }

function tableOf(m: ModuleView, target: Target) {
  return m.tables.find((x) => x.name.toLowerCase() === String(target.table ?? '').toLowerCase())
}

// Where a value is drawn in the page's frame, as the page measured it.
type Box = { x: number; y: number; w: number; h: number }
const isBox = (b: unknown): b is Box =>
  !!b &&
  typeof b === 'object' &&
  ['x', 'y', 'w', 'h'].every((k) => Number.isFinite((b as Record<string, unknown>)[k]))

// What a double-click on a value asks for, from the table as the core has it: its field's whole
// value edited in place; the value beside the page when it runs to several lines (the editor is
// one line); or why it can't be typed (worked out, or kept from where it came from).
export function editOf(
  table: TableData,
  target: Target,
):
  | { at: 'here'; field: FieldView; row: RowView }
  | { at: 'beside'; field: FieldView }
  | { at: 'fixed'; why: string }
  | null {
  const want = String(target.field ?? '').toLowerCase()
  const field = table.fields.find((f) => f.name.toLowerCase() === want || f.slug === want)
  const row = table.rows.find((r) => r.id === target.row)
  if (!field || !row) return null
  if (!canEdit(field)) return { at: 'fixed', why: whyFixed(field, false) }
  const value = row.values[field.slug]
  if (typeof value === 'string' && value.includes('\n')) return { at: 'beside', field }
  return { at: 'here', field, row }
}

// a row, or the rows a figure counted, open by the one opener (L14), as a link to them would
function openTarget(m: ModuleView, target: Target) {
  const t = tableOf(m, target)
  if (!t) return
  if (target.row)
    openLink(
      `#/table/${t.id}/${target.row}${target.field ? `?field=${encodeURIComponent(target.field)}` : ''}`,
    )
  else if (Array.isArray(target.rows))
    openLink(`#/table/${t.id}?only=${target.rows.map(encodeURIComponent).join(',')}`)
  else openLink(`#/table/${t.id}`)
}

export function PageView({
  m,
  page,
  version,
  record,
  choice,
  head,
  acts,
  under,
  saved,
  onEdited,
  onTabValue,
  tabWords,
  beside,
}: {
  m: ModuleView
  page: PageSummary
  version: number // a change in the world: the page asks again
  record?: string // the row it is drawn for, on that row's page
  choice?: Record<string, string> | undefined // a made tab's pick (a month), for alpha.tab()
  // a made tab's own line, on the page's head line: its choosers and as-of at the left, its acts
  // beside Download PDF, and what it says under it (a make that failed)
  head?: ReactNode
  acts?: ReactNode
  under?: ReactNode
  saved?: string | null | undefined // a saved version of a made tab: drawn with its own page
  onEdited?: (() => void) | undefined // a value changed from the page: a made tab is made again
  onTabValue?: ((key: string) => void) | undefined // a made tab's value clicked: where it came from
  // a made tab's value double-clicked: edited in place, kept as the person's draft
  tabWords?:
    | { of: (key: string) => string | null; save: (key: string, text: string) => Promise<boolean> }
    | undefined
  beside?: ReactNode // a made tab's value's side panel, where the page's own source panel goes
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [html, setHtml] = useState<string | null>(null)
  const [height, setHeight] = useState(480)
  const [problem, setProblem] = useState<string | null>(null)
  const [printing, setPrinting] = useState(false)
  const agents = useAgents(0)
  // a figure's source, opened beside the page: the page
  // stays where it was, and closing the panel leaves the person on it
  const [source, setSource] = useState<{ table: TableData; row: string; field: string } | null>(
    null,
  )
  // a value being edited in place: the window's editor over where the page drew it
  const [editing, setEditing] = useState<{
    tableId: string
    field: FieldView
    row: RowView
    box: Box
  } | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const [words, setWords] = useState<{ key: string; box: Box } | null>(null)
  const inputs = useRef<Record<string, string>>({})
  const base = `/api/modules/${m.id}/pages/${page.name}`

  const picked = choice ? JSON.stringify(choice) : ''
  useEffect(() => {
    setHtml(null)
    setProblem(null)
    const q = [
      record && `record=${encodeURIComponent(record)}`,
      picked && `choice=${encodeURIComponent(picked)}`,
      saved && `version=${encodeURIComponent(saved)}`,
    ].filter(Boolean)
    api.get<{ html: string }>(q.length ? `${base}?${q.join('&')}` : base).then(
      (p) => setHtml(p.html),
      (err) => setProblem(err instanceof Problem ? err.message : 'The page did not load.'),
    )
  }, [base, record, picked, saved])

  const send = () => frame.current?.contentWindow?.postMessage({ alpha: 'theme', ...look() }, '*')
  useEffect(() => {
    if (version >= 0) frame.current?.contentWindow?.postMessage({ alpha: 'refresh' }, '*')
  }, [version])
  // the open source follows the world too: a value corrected in the panel shows at once
  const sourceTable = source?.table.id
  useEffect(() => {
    if (version < 0 || !sourceTable) return
    api.get<TableData>(`/api/tables/${sourceTable}`).then(
      (table) => setSource((s) => (s && s.table.id === table.id ? { ...s, table } : s)),
      () => undefined,
    )
  }, [version, sourceTable])

  useEffect(() => {
    const onMessage = async (e: MessageEvent) => {
      const win = frame.current?.contentWindow
      if (!win || e.source !== win) return
      const msg = (e.data ?? {}) as {
        alpha?: string
        id?: number
        op?: string
        args?: Record<string, unknown>
        height?: number
        target?: Target
        values?: Record<string, string>
        words?: string
        agent?: string
        box?: unknown
      }
      if (msg.alpha === 'ask') {
        try {
          const { value } = await api.post<{ value: unknown }>(`${base}/ask`, {
            op: msg.op,
            args: msg.args ?? {},
          })
          win.postMessage({ alpha: 'answer', id: msg.id, value }, '*')
        } catch (err) {
          const words = wordsOf(err)
          win.postMessage({ alpha: 'answer', id: msg.id, problem: words }, '*')
        }
      } else if (msg.alpha === 'height' && typeof msg.height === 'number') {
        setHeight(Math.max(120, msg.height))
      } else if (msg.alpha === 'open' && msg.target?.tab && onTabValue) {
        onTabValue(msg.target.tab)
      } else if (msg.alpha === 'edit' && msg.target?.tab && tabWords && isBox(msg.box)) {
        setWords({ key: msg.target.tab, box: msg.box })
      } else if (msg.alpha === 'open' && msg.target) {
        const target = msg.target
        const t = tableOf(m, target)
        // one value of one row: its source beside the page; anything else opens the table
        if (t && target.row && target.field) {
          try {
            const table = await api.get<TableData>(`/api/tables/${t.id}`)
            const want = target.field.toLowerCase()
            const field = table.fields.find((f) => f.name.toLowerCase() === want || f.slug === want)
            if (field && table.rows.some((r) => r.id === target.row))
              setSource({ table, row: target.row, field: field.slug })
            else openTarget(m, target)
          } catch (err) {
            setProblem(wordsOf(err))
          }
        } else openTarget(m, target)
      } else if (msg.alpha === 'edit' && msg.target?.row && msg.target.field && isBox(msg.box)) {
        // the page only says where the value is: the window reads the row itself, draws its own
        // editor there, and writes only what the person types, as their edit
        const box = msg.box
        const t = tableOf(m, msg.target)
        try {
          if (!t) throw new Problem('That table is not in this module.')
          const table = await api.get<TableData>(`/api/tables/${t.id}`)
          const asked = editOf(table, msg.target)
          if (!asked) throw new Problem('That value is not on the row any more.')
          if (asked.at === 'fixed') setProblem(asked.why)
          else if (asked.at === 'beside')
            setSource({ table, row: msg.target.row, field: asked.field.slug })
          else {
            setProblem(null)
            setRefused(null)
            setEditing({ tableId: t.id, field: asked.field, row: asked.row, box })
          }
        } catch (err) {
          setProblem(wordsOf(err))
        }
      } else if (msg.alpha === 'inputs' && msg.values) {
        inputs.current = msg.values
      } else if (msg.alpha === 'say' && typeof msg.words === 'string' && msg.words.trim()) {
        // a page's button asks Alpha in the person's words, at once: the press is the ask (Kenil,
        // 16 Nov); what Alpha then does goes through its own cards
        void ask(msg.words.trim().slice(0, 500), typeof msg.agent === 'string' ? msg.agent : null)
      }
    }
    window.addEventListener('message', onMessage)
    // the page follows the window's light or dark
    const themed = new MutationObserver(send)
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const mac = window.matchMedia('(prefers-color-scheme: dark)')
    mac.addEventListener('change', send)
    return () => {
      window.removeEventListener('message', onMessage)
      themed.disconnect()
      mac.removeEventListener('change', send)
    }
  })

  const print = async () => {
    setPrinting(true)
    setProblem(null)
    try {
      await api.download(
        `${base}/pdf`,
        {
          inputs: inputs.current,
          ...(record ? { record } : {}),
          ...(choice ? { choice } : {}),
          ...(saved ? { version: saved } : {}),
        },
        `${page.title}.pdf`,
      )
    } catch (err) {
      setProblem(err instanceof Problem ? err.message : 'The PDF was not made.')
    } finally {
      setPrinting(false)
    }
  }

  // a button naming one of the module's agents asks it, straight; else the Chief of staff
  const ask = async (words: string, agent: string | null) => {
    const to = agent
      ? agents.find((a) => a.from.module === m.id && a.name.toLowerCase() === agent.toLowerCase())
      : undefined
    try {
      await api.post('/api/say', { words, from: m.id, ...(to ? { named: [to.id] } : {}) })
    } catch (err) {
      setProblem(wordsOf(err))
    }
  }

  // a document uses the window's whole width, its Download PDF at the right edge
  const wide = !!html && /<meta\s+name=["']alpha-look["']\s+content=["']document["']/i.test(html)
  const opened = source && {
    row: source.table.rows.find((r) => r.id === source.row),
    field: source.table.fields.find((f) => f.slug === source.field),
    first: source.table.fields.find((f) => f.kind === 'text'),
  }
  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1 overflow-y-auto">
        {/* a page's acts wrap to a second line in a narrow place; a made tab's line stays one */}
        <div
          className={cn(
            'flex items-center gap-x-3 px-7 pt-4',
            // a made tab's line is one line, its words cut short where room is short
            head ? 'flex-nowrap' : 'flex-wrap gap-y-2',
            !wide && 'max-w-page',
          )}
        >
          {head}
          <span className="min-w-0 flex-1 truncate text-ink-3 text-sm">
            {problem ?? (html ? '' : 'Loading the page…')}
          </span>
          {acts}
          {head ? (
            // a made tab's line: Download PDF as its icon, named in its tip, so the line stays one
            <Button
              size="sm"
              variant="ghost"
              aria-label="Download PDF"
              data-tip={printing ? 'Making the PDF' : 'Download PDF'}
              busy={printing}
              disabled={!html}
              onClick={print}
            >
              {!printing && <Download className="size-3.5" />}
            </Button>
          ) : (
            <Button size="sm" disabled={!html || printing} onClick={print}>
              <Download className="size-3.25" />
              {printing ? 'Making the PDF…' : 'Download PDF'}
            </Button>
          )}
        </div>
        {under && <div className={cn('px-7 pt-3', !wide && 'max-w-page')}>{under}</div>}
        {html && (
          <div className="relative">
            {/* biome-ignore lint/a11y/useIframeTitle: named for a screen reader by aria-label; a title shows as the browser's own tip over the whole page */}
            <iframe
              ref={frame}
              aria-label={page.title}
              sandbox="allow-scripts"
              srcDoc={html}
              onLoad={send}
              className="block w-full border-0"
              style={{ height }}
            />
            {words && tabWords && (
              <WordsInPlace
                key={words.key}
                box={words.box}
                start={tabWords.of(words.key) ?? ''}
                onDone={async (text) => {
                  if (text === undefined || text === (tabWords.of(words.key) ?? '')) {
                    setWords(null)
                    return
                  }
                  if (await tabWords.save(words.key, text)) setWords(null)
                }}
              />
            )}
            {editing && (
              <InPlace
                key={`${editing.row.id}:${editing.field.slug}`}
                editing={editing}
                refused={refused}
                onDone={async (value) => {
                  if (value === undefined) {
                    setEditing(null)
                    return true
                  }
                  try {
                    await api.post(`/api/tables/${editing.tableId}/rows/${editing.row.id}`, {
                      field: editing.field.name,
                      value,
                    })
                    setEditing(null)
                    onEdited?.()
                    return true
                  } catch (err) {
                    setRefused(wordsOf(err))
                    return false
                  }
                }}
              />
            )}
          </div>
        )}
      </div>
      {beside}
      {source && opened?.row && opened.field && (
        <SourcePanel
          tableId={source.table.id}
          table={source.table.name}
          row={opened.row}
          field={opened.field}
          rowName={
            opened.first
              ? show(opened.first, opened.row.values[opened.first.slug], source.table.names)
              : ''
          }
          names={source.table.names}
          onClose={() => setSource(null)}
        />
      )}
    </div>
  )
}

// The window's own editor over a value the page drew: the table's in-place editor (T4) on the
// field's whole value, written as the page shows it ($31,900), with its tick and cross (L13), as
// wide as the value or wider, from the value's left edge, kept inside the frame; the tick, Enter or leaving saves what the person typed, the cross
// or Escape leaves it. A refusal shows under it.
function InPlace({
  editing,
  refused,
  onDone,
}: {
  editing: { field: FieldView; row: RowView; box: Box }
  refused: string | null
  onDone: (value: unknown) => Promise<boolean>
}) {
  const { field, row, box } = editing
  // the box, then its tick and cross (L13): as wide as the value or wider
  const width = Math.max(box.w + 96, 240)
  // from the value's left edge, as a page draws its values (a stat's figure, a line's words)
  const from = box.x - 8
  return (
    <div
      className="absolute z-(--z-raised) flex flex-col gap-1"
      style={{
        top: Math.max(0, box.y + box.h / 2 - 19),
        left: `max(0px, min(${from}px, calc(100% - ${width}px)))`,
        width,
      }}
    >
      <div className="rounded-md bg-surface p-1 shadow-pop">
        <EditCell field={field} value={row.values[field.slug]} onDone={onDone} pair />
      </div>
      {refused && (
        <p className="rounded-md bg-surface px-2 py-1 text-bad text-sm shadow-pop">{refused}</p>
      )}
    </div>
  )
}

// A made tab's value edited in place, over where the page drew it (words or a figure, typed as it
// shows): a box as wide as it, with its tick and cross (L13); the tick, Enter or leaving the box
// keeps it as the person's draft, the cross or Escape leaves it.
function WordsInPlace({
  box,
  start,
  onDone,
}: {
  box: Box
  start: string
  onDone: (text: string | undefined) => Promise<void>
}) {
  const [text, setText] = useState(start)
  // the words' width and the tick and cross beside them, never wider than the page
  const width = `min(${Math.max(box.w + 16, 320) + 72}px, 100%)`
  return (
    <div
      className="absolute z-(--z-raised) flex items-start gap-1.5 rounded-md bg-surface p-1 shadow-pop"
      style={{
        top: Math.max(0, box.y - 6),
        left: `max(0px, min(${box.x - 8}px, calc(100% - ${width})))`,
        width,
      }}
    >
      <textarea
        // biome-ignore lint/a11y/noAutofocus: the box opens where the person double-clicked, to type in
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Words"
        value={text}
        rows={Math.max(1, Math.ceil(box.h / 22))}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void onDone(text)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            void onDone(undefined)
          }
          // Enter keeps it, as every box edited in place; Shift+Enter starts a new line in words
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void onDone(text)
          }
        }}
        className="min-w-0 flex-1 resize-none rounded-md bg-surface px-2.5 py-1.5 text-ink text-md outline-none ring-2 ring-accent ring-inset"
      />
      <SaveCancel onSave={() => void onDone(text)} onCancel={() => void onDone(undefined)} />
    </div>
  )
}
