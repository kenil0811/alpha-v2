// A row's view, drawn in the side panel and, with Open page, as the row's own page: every field
// with its value and mark (a double-click changes it, as the person's word; a right-click says
// where it came from, its history and the rest); its notes; the rows that are part of it (a deal's
// yearly figures) as small tables with New; its tasks; and the documents on it (a deal's CIM),
// which a file dropped on the view joins at once. Its own page also has the rows that link to it,
// the notes that mention it, and the pages and files its values were read from.
import type { FieldView, RowAround, RowFileView, RowView, TasksView } from '@alpha/core/api'
import { FileText, Plus, Unlink } from 'lucide-react'
import { type DragEvent, useEffect, useState } from 'react'
import { api, Problem } from '../api.ts'
import { fileHref } from '../FileView.tsx'
import { FitOnRow } from '../fit/marks.tsx'
import { openLink } from '../opened.ts'
import { RowTabs } from '../RecordPages.tsx'
import { TaskList } from '../TaskLine.tsx'
import { NewTask } from '../Tasks.tsx'
import { dayWords } from '../time.ts'
import { Button } from '../ui/button.tsx'
import { cutTip } from '../ui/cut-tip.ts'
import { Discussion } from '../ui/discussion.tsx'
import { DropZone, dropped } from '../ui/drop-zone.tsx'
import { Failed, useFailed } from '../ui/failed.tsx'
import { Select } from '../ui/field.tsx'
import { More } from '../ui/more.tsx'
import { MenuItem } from '../ui/popover.tsx'
import { SidePanel } from '../ui/side-panel.tsx'
import { AddRow } from './AddRow.tsx'
import { useFitLines } from './context.ts'
import { FieldList } from './FieldList.tsx'
import type { Grey } from './GreyChoice.tsx'
import { ReadLine } from './Mirror.tsx'
import { Notes } from './Notes.tsx'
import { RowButtonBar } from './RowButtons.tsx'
import { useSources } from './sources.ts'
import { EMPTY_WORDS, show } from './values.ts'

// A number that changes whenever a row's values do, so a tab drawn for it is drawn again.
const changeOf = (values: Record<string, unknown>) => {
  let h = 0
  for (const c of JSON.stringify(values)) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

// The side panel's way in: the row's view, with Open full to its own page.
// A row's address, its table's number then its own (1.3.4), where both have one.
export const rowAddress = (t: { number?: string | null }, r: { number?: number }) =>
  t.number && r.number ? `${t.number}.${r.number}` : undefined

export function RowPanel({
  title,
  number,
  onClose,
  ...rest
}: Parameters<typeof RowBody>[0] & {
  title: string
  number?: string | undefined
  onClose: () => void
}) {
  const row = useSources(rest.row) // a table's read carries only what its cells draw
  return (
    <SidePanel
      title={
        <>
          {title || 'A row'}
          {number && <span className="ml-2 font-normal text-ink-3 tabular-nums">{number}</span>}
        </>
      }
      onClose={onClose}
      full={`#/row/${row.id}`}
    >
      {/* the row's tabs, the same as its own page's, with Details first (tabs on every row) */}
      <RowTabs row={row.id} table={rest.tableId} version={changeOf(row.values)}>
        <RowBody {...rest} row={row} />
      </RowTabs>
    </SidePanel>
  )
}

export function RowBody({
  tableId,
  kinds,
  row,
  fields,
  names,
  onField,
  onEdit,
  page = false,
  only,
  columns = false,
}: {
  // one part of the view, for a block of the record page:
  // its fields, its notes, one part (part:<table id>), what links to it, where it was read from,
  // its tasks or its files
  only?: string | undefined
  columns?: boolean // its fields across the width in columns
  tableId: string
  kinds: string[] | null // the kinds of document the table's rows take
  row: RowView
  fields: FieldView[]
  names: Record<string, string>
  onField: (slug: string) => void
  onEdit?: ((field: FieldView, value: unknown, grey?: Grey) => Promise<boolean>) | undefined // none: kept elsewhere
  page?: boolean // the row's own page: what links to it and where it was read from too
}) {
  const path = `/api/tables/${tableId}/rows/${row.id}/files`
  const [files, setFiles] = useState<RowFileView[]>([])
  const [tasks, setTasks] = useState<TasksView | null>(null)
  const [around, setAround] = useState<RowAround | null>(null)
  const [adding, setAdding] = useState<RowAround['parts'][number] | null>(null)
  const notes = fields.find((f) => f.kind === 'notes')
  const fit = useFitLines()
  // what a part could not load is said at the panel's top, with Retry
  const { failed, ok, fail } = useFailed()
  const [tries, setTries] = useState(0)
  const loadAround = () =>
    api.get<RowAround>(`/api/rows/${row.id}/around`).then(ok(setAround), fail)
  const loadTasks = () => api.get<TasksView>(`/api/tasks?row=${row.id}`).then(ok(setTasks), fail)
  const [problem, setProblem] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const shows = (what: string) => !only || only === what
  // the row comes again whenever the world changes: its files are asked again with it
  useEffect(() => {
    void tries
    if (row.id) api.get<RowFileView[]>(path).then(ok(setFiles), fail)
    if (row.id) void loadAround()
    if (row.id) void loadTasks()
  }, [path, row, tableId, tries])
  const act = (p: Promise<RowFileView[]>) =>
    p.then(
      (f) => {
        setFiles(f)
        setProblem(null)
      },
      (err: unknown) =>
        setProblem(err instanceof Problem ? err.message : 'That did not go through.'),
    )
  const add = (list: File[]) => {
    for (const f of list) act(api.uploadTo(path, f))
  }
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    add(dropped(e))
  }
  // the places its values came from, once each
  const places = new Map<string, { url?: string; file?: string; label: string }>()
  for (const s of Object.values(row.sources)) {
    const o = s?.open
    if (!o) continue
    if ('url' in o && URL.canParse(o.url))
      places.set(o.url, { url: o.url, label: new URL(o.url).host })
    if ('file' in o)
      places.set(o.file, {
        file: o.file,
        label: files.find((f) => f.hash === o.file)?.name ?? 'The file it was read from',
      })
  }
  return (
    <>
      {failed && (
        <Failed className="px-4.5 pt-3" words={failed} onRetry={() => setTries((t) => t + 1)} />
      )}
      {/* the buttons its automations put on each row (shown only where there are some) */}
      {!only && row.id && (
        <div className="px-4.5 pt-3 empty:hidden">
          <RowButtonBar row={row} />
        </div>
      )}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a drop target for files; Add a file is the keyboard way */}
      <div
        className="relative"
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        {shows('fields') && (
          <>
            <ReadLine row={row} />
            <FieldList
              tableId={tableId}
              fields={fields}
              row={row}
              names={names}
              onField={onField}
              onEdit={onEdit}
              columns={columns}
              hideable={only === 'fields'}
            />
          </>
        )}
        {/* how it fits what they are looking for, before its fields are read one by one */}
        {fit && row.fit && shows('fit') && (
          <div className="flex flex-col gap-2 border-hair border-b p-4.5">
            {!only && <div className="font-semibold text-ink-3 text-sm">How it fits</div>}
            <FitOnRow fit={fit} marks={row.fit} />
          </div>
        )}
        {/* what was said on the row (A8), right after its fields */}
        {row.id && shows('discussion') && (
          <div className="flex flex-col gap-2 border-hair border-b p-4.5">
            {!only && <div className="font-semibold text-ink-3 text-sm">Discussion</div>}
            <Discussion row={row.id} />
          </div>
        )}
        {notes && shows('notes') && (
          <div className="flex flex-col gap-2 border-hair border-b p-4.5">
            {!only && <div className="font-semibold text-ink-3 text-sm">{notes.name}</div>}
            <Notes
              value={
                typeof row.values[notes.slug] === 'string' ? (row.values[notes.slug] as string) : ''
              }
              onSave={onEdit ? (text) => onEdit(notes, text || null) : undefined}
            />
          </div>
        )}
        {around?.parts
          .filter((p) => shows(`part:${p.table.id}`))
          .map((p) => (
            <div key={p.table.id} className="flex flex-col gap-2 border-hair border-b p-4.5">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-ink-3 text-sm">
                  {p.table.name} · {p.count}
                </div>
                {p.count > 0 && (
                  <a
                    href={`#/table/${p.table.id}?of=${row.id}`}
                    className="text-accent text-sm hover:underline"
                  >
                    Open as a table
                  </a>
                )}
              </div>
              {p.rows.length > 0 && <PartTable part={p} />}
              {p.count > p.rows.length && (
                <span className="text-ink-3 text-sm">and {p.count - p.rows.length} more</span>
              )}
              {onEdit && (
                <Button size="sm" variant="ghost" className="w-fit" onClick={() => setAdding(p)}>
                  <Plus className="size-3.25" />
                  Add
                </Button>
              )}
            </div>
          ))}
        {page &&
          shows('linked') &&
          around &&
          (around.links.length > 0 || around.mentions.length > 0) && (
            <div className="flex flex-col gap-2 border-hair border-b p-4.5">
              {!only && <div className="font-semibold text-ink-3 text-sm">Linked here</div>}
              {[
                ...around.links.map((l) => ({
                  key: `l${l.table.id}${l.field}`,
                  what: `${l.table.name} · ${l.field}`,
                  rows: l.rows,
                })),
                ...around.mentions.map((m) => ({
                  key: `m${m.table.id}`,
                  what: `Mentioned in ${m.table.name}`,
                  rows: m.rows,
                })),
              ].map((g) => (
                <div key={g.key} className="flex flex-col">
                  <span className="text-ink-3 text-sm">{g.what}</span>
                  {g.rows.slice(0, 12).map((r) => (
                    <a
                      key={r.id}
                      href={`#/row/${r.id}`}
                      className="truncate py-0.5 text-ink text-md hover:underline"
                    >
                      {r.name}
                    </a>
                  ))}
                  {g.rows.length > 12 && (
                    <span className="text-ink-3 text-sm">and {g.rows.length - 12} more</span>
                  )}
                </div>
              ))}
            </div>
          )}
        {page && shows('read') && places.size > 0 && (
          <p className="p-4.5 text-md text-ink-2">
            Alpha read it from{' '}
            {[...places.values()].map((p, i, all) => (
              <span key={p.url ?? p.file}>
                {i > 0 && (i === all.length - 1 ? ' and ' : ', ')}
                <a
                  href={p.url ?? fileHref({ file: p.file as string })}
                  {...(p.url ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="text-accent hover:underline"
                >
                  {p.label}
                </a>
              </span>
            ))}
            .
          </p>
        )}
        {shows('tasks') && (
          <div className="flex flex-col gap-2 p-4.5">
            <div className="font-semibold text-ink-3 text-sm">
              Tasks
              {tasks?.lines.length
                ? ` · ${tasks.lines.filter((t) => t.state !== 'done' && t.state !== 'dropped').length} open`
                : ''}
            </div>
            {tasks && tasks.lines.length > 0 && (
              <TaskList lines={tasks.lines} onChange={() => void loadTasks()} />
            )}
            <NewTask
              on={{ row: row.id }}
              placeholder="A task on this row"
              onAdded={() => void loadTasks()}
            />
          </div>
        )}
        {shows('files') && (
          <div className="flex flex-col gap-2 p-4.5">
            {!only && <div className="font-semibold text-ink-3 text-sm">Documents</div>}
            {/* one drop zone for files: drop on it or click to choose */}
            <DropZone onFiles={add}>
              {files.map((f) => (
                <div
                  key={f.hash}
                  className="flex flex-col gap-1 rounded-md border border-hair px-2.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="size-3.5 shrink-0 text-ink-3" />
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left text-md text-ink hover:underline"
                      {...cutTip(f.name)}
                      onClick={(e) => openLink(fileHref({ file: f.hash }), e)}
                    >
                      {f.name}
                    </button>
                    <More label={`More for ${f.name}`} shown>
                      {(close) => (
                        <MenuItem
                          onClick={() => {
                            close()
                            act(api.post<RowFileView[]>(`${path}/${f.hash}`, { off: true }))
                          }}
                        >
                          <Unlink className="size-3.5" />
                          Take off this row
                        </MenuItem>
                      )}
                    </More>
                  </div>
                  <div className="flex items-center gap-2 text-ink-3 text-sm">
                    {kinds?.length ? (
                      <Select
                        aria-label="What kind of document it is"
                        className="h-6.5 text-sm"
                        value={f.kind ?? ''}
                        onChange={(e) =>
                          act(
                            api.post<RowFileView[]>(`${path}/${f.hash}`, {
                              kind: e.target.value || null,
                            }),
                          )
                        }
                      >
                        <option value="">No kind given</option>
                        {kinds.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      f.kind && <span>{f.kind}</span>
                    )}
                    <span className="truncate">
                      {f.by}, {dayWords(f.at)}
                      {f.read === 'reading'
                        ? ' · being read'
                        : f.read === 'kept'
                          ? ' · saved, not read'
                          : ''}
                    </span>
                  </div>
                </div>
              ))}
            </DropZone>
            {problem && <div className="text-bad text-sm">{problem}</div>}
          </div>
        )}
        {dragging && (
          <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-xl border border-accent-line border-dashed bg-surface/80 text-ink-2">
            Drop to keep it on this row
          </div>
        )}
      </div>
      {adding && (
        <AddRow
          tableId={adding.table.id}
          name={adding.table.name}
          fields={adding.fields}
          fixed={{ [adding.relation]: row.id }}
          dialog
          onClose={() => {
            setAdding(null)
            void loadAround()
          }}
        />
      )}
    </>
  )
}

// A row's parts as a small table: a column a field, at most four, each row opening its own view.
// A row's parts as a small table: its first three fields, one line a row, long words cut with the
// whole on the tip; Open as a table shows them all.
function PartTable({ part }: { part: RowAround['parts'][number] }) {
  const cols = part.fields.slice(0, 3)
  return (
    <div>
      <table className="w-full table-fixed border-collapse text-md">
        <thead>
          <tr>
            {cols.map((f) => (
              <th
                key={f.id}
                className="border-line border-b py-1 pr-3 text-left font-normal text-ink-3 text-sm"
              >
                {f.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {part.rows.map((r) => (
            <tr key={r.id} className="hover:bg-hover">
              {cols.map((f, i) => (
                <td
                  key={f.id}
                  className="truncate border-hair border-b py-1.5 pr-3"
                  {...cutTip(show(f, r.values[f.slug], part.names))}
                >
                  {i === 0 ? (
                    <a href={`#/row/${r.id}`} className="text-ink hover:underline">
                      {show(f, r.values[f.slug], part.names) || EMPTY_WORDS}
                    </a>
                  ) : (
                    <span className="text-ink-2">{show(f, r.values[f.slug], part.names)}</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
