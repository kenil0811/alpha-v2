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
  SayAbout,
  TableView as TableData,
} from '@alpha/core/api'
import { Download } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useAgents } from './Agents.tsx'
import { api, Problem, wordsOf } from './api.ts'
import { openLink } from './opened.ts'
import { Beside, useHold } from './PageBeside.tsx'
import { type Box, InPlace, WordsInPlace } from './PageEditors.tsx'
import { TabValuePanel } from './TabValuePanel.tsx'
import { SourcePanel } from './table/SourcePanel.tsx'
import { canEdit, readValue, rowsGone, show, whyFixed } from './table/values.ts'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { DeleteItem, MenuItem, Popover } from './ui/popover.tsx'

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
  tabValueUrl,
  tabWords,
  rowTable,
  onRan,
  about,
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
  // a made tab's value clicked: where it came from, beside the page (its panel's address by key)
  tabValueUrl?: ((key: string) => string) | undefined
  // a made tab's value double-clicked: edited in place, kept as the person's draft
  tabWords?:
    | { of: (key: string) => string | null; save: (key: string, text: string) => Promise<boolean> }
    | undefined
  // the table of the row it is drawn for: a page's form sets that row's fields, and its buttons
  // run the automations that row's own buttons run (tabs on every row, step 4)
  rowTable?: string | undefined
  onRan?: (() => void) | undefined // a button's automation started on the row, or Alpha was asked
  about?: SayAbout | undefined // what a page's ask button is about: a row, or a tab as it shows
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const { hold, held } = useHold(frame)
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
  // a made tab's value whose source shows beside the page (its key), in place of a row's source
  const [tabValue, setTabValue] = useState<string | null>(null)
  // a row's value right-clicked in the page: that row's menu where the pointer is, and its Delete
  const [rowMenu, setRowMenu] = useState<{ target: Target; x: number; y: number } | null>(null)
  const [removing, setRemoving] = useState<Target | null>(null)
  const inputs = useRef<Record<string, string>>({})
  const base = `/api/modules/${m.id}/pages/${page.name}`

  const picked = choice ? JSON.stringify(choice) : ''
  useEffect(() => {
    setHtml(null)
    setProblem(null)
    setTabValue(null) // another month or version: the panel beside the page was the last one's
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
        button?: string
        table?: string
        x?: number
        y?: number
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
        const next = Math.max(120, msg.height)
        setHeight(next)
        held(next)
      } else if (msg.alpha === 'open' && msg.target?.tab && tabValueUrl) {
        // one side panel at a time; the same value clicked again closes it (Kenil, 30 Nov)
        const key = msg.target.tab
        hold()
        setSource(null)
        setTabValue((was) => (was === key ? null : key))
      } else if (msg.alpha === 'edit' && msg.target?.tab && tabWords && isBox(msg.box)) {
        setWords({ key: msg.target.tab, box: msg.box })
      } else if (msg.alpha === 'open' && msg.target) {
        const target = msg.target
        const t = tableOf(m, target)
        // one value of one row: its source beside the page, the one panel there is, and the same
        // value clicked again closes it; anything else opens the table
        if (t && target.row && target.field) {
          try {
            const table = await api.get<TableData>(`/api/tables/${t.id}`)
            const want = target.field.toLowerCase()
            const field = table.fields.find((f) => f.name.toLowerCase() === want || f.slug === want)
            const row = target.row
            if (field && table.rows.some((r) => r.id === row)) {
              hold()
              setTabValue(null)
              setSource((was) =>
                was && was.row === row && was.field === field.slug
                  ? null
                  : { table, row, field: field.slug },
              )
            } else openTarget(m, target)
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
      } else if (msg.alpha === 'menu' && msg.target?.row && msg.target.table) {
        const r = frame.current?.getBoundingClientRect()
        const at = (v: unknown) => (typeof v === 'number' ? v : 0)
        setRowMenu({
          target: msg.target,
          x: (r?.left ?? 0) + at(msg.x),
          y: (r?.top ?? 0) + at(msg.y),
        })
      } else if (msg.alpha === 'add' && msg.values && msg.table && record && rowTable) {
        // a form that adds: a new row of a table that links to this row, linked to it, as the
        // person adds one in the table
        const values = msg.values
        try {
          const t = tableOf(m, { table: msg.table })
          if (!t) throw new Problem(`${msg.table} is not in this module.`)
          const table = await api.get<TableData>(`/api/tables/${t.id}`)
          const link = table.fields.find((f) => f.kind === 'relation' && f.relatesTo === rowTable)
          if (!link) throw new Problem(`${table.name} does not link to this row.`)
          const read: Record<string, unknown> = { [link.name]: record }
          for (const [name, typed] of Object.entries(values)) {
            const field = table.fields.find((f) => f.name === name)
            if (!field) throw new Problem(`${table.name} has no ${name}.`)
            const v = readValue(field, String(typed))
            if ('problem' in v) throw new Problem(v.problem)
            read[field.name] = v.value
          }
          await api.post(`/api/tables/${t.id}/rows`, { values: read })
          setProblem(`Added to ${table.name}.`)
        } catch (err) {
          setProblem(wordsOf(err))
        }
      } else if (msg.alpha === 'set' && msg.values && record && rowTable) {
        // a form's Save: each field set as the person typed it, as a cell typed over
        const values = msg.values
        try {
          const table = await api.get<TableData>(`/api/tables/${rowTable}`)
          const row = table.rows.find((r) => r.id === record)
          for (const [name, typed] of Object.entries(values)) {
            const field = table.fields.find((f) => f.name === name)
            if (!field || !row) throw new Problem(`${name} is not on this row any more.`)
            const read = readValue(field, String(typed), row.values[field.slug])
            if ('problem' in read) throw new Problem(read.problem)
            await api.post(`/api/tables/${rowTable}/rows/${record}`, {
              field: field.name,
              value: read.value,
            })
          }
          setProblem(`Saved ${Object.keys(values).join(', ')}.`)
        } catch (err) {
          setProblem(wordsOf(err))
        }
      } else if (msg.alpha === 'run' && typeof msg.button === 'string' && record && rowTable) {
        // a button that runs what the row's own button of that name runs, through its door
        try {
          const table = await api.get<TableData>(`/api/tables/${rowTable}`)
          const b = table.buttons?.find((x) => x.label.toLowerCase() === msg.button?.toLowerCase())
          if (!b)
            throw new Problem(
              `There is no ${msg.button} on this row: its automation is off, or gone.`,
            )
          await api.post(`/api/automations/${b.automation}/run`, { row: record })
          setProblem(`Started ${b.label}; Logs says how it went.`)
          onRan?.()
        } catch (err) {
          setProblem(wordsOf(err))
        }
      } else if (msg.alpha === 'inputs' && msg.values) {
        inputs.current = msg.values
      } else if (msg.alpha === 'say' && typeof msg.words === 'string' && msg.words.trim()) {
        // a page's button asks Alpha in the person's words, at once: the press is the ask (Kenil,
        // 16 Nov); what Alpha then does goes through its own cards
        void ask(msg.words.trim().slice(0, 500), typeof msg.agent === 'string' ? msg.agent : null)
        // a tab it asked about is made again once what it reads has changed (Kenil, 1 Dec: Key
        // insights drafted show without Regenerate)
        onRan?.()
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
      await api.post('/api/say', {
        words,
        from: m.id,
        ...(to ? { named: [to.id] } : {}),
        // a page drawn for a row is about that row, or the tab it draws
        ...(about ? { about } : record ? { about: { kind: 'row', row: record } } : {}),
      })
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
      {tabValue && tabValueUrl && (
        <Beside>
          <TabValuePanel
            url={tabValueUrl(tabValue)}
            version={version}
            onClose={() => {
              hold()
              setTabValue(null)
            }}
          />
        </Beside>
      )}
      <Popover point={rowMenu} open={!!rowMenu} onClose={() => setRowMenu(null)}>
        <div className="flex min-w-40 flex-col p-1">
          <MenuItem
            onClick={() => {
              if (rowMenu?.target.row)
                openTarget(m, {
                  ...(rowMenu.target.table ? { table: rowMenu.target.table } : {}),
                  row: rowMenu.target.row,
                })
              setRowMenu(null)
            }}
          >
            Open
          </MenuItem>
          <DeleteItem
            onClick={() => {
              setRemoving(rowMenu?.target ?? null)
              setRowMenu(null)
            }}
          />
        </div>
      </Popover>
      {/* a row deleted from a page: asked as in a table, through the table's own door (R3) */}
      <Confirm
        open={!!removing}
        title="Delete this row?"
        yes="Delete"
        done={rowsGone(1)}
        onClose={() => setRemoving(null)}
        onYes={async () => {
          const t = removing ? tableOf(m, removing) : undefined
          if (!t || !removing?.row) return false
          try {
            await api.post(`/api/tables/${t.id}/rows/remove`, { rows: [removing.row] })
            return true
          } catch (err) {
            setProblem(wordsOf(err))
            return false
          }
        }}
      >
        It goes to the trash, and comes back from Logs.
      </Confirm>
      {source && opened?.row && opened.field && (
        <Beside>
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
            onClose={() => {
              hold()
              setSource(null)
            }}
          />
        </Beside>
      )}
    </div>
  )
}
