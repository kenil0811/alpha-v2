// A task, a run, a person, a row or a card open beside the page, and a rule, the rows a
// figure counted, a workflow's step, something connected and the day: its own page, narrow, in the side panel, with Open page to the page itself at
// the panel's foot. A link to one of them opens it here, over the centre of the window (never over
// the assistant); a ⌘-click or Open page goes to the page. A link inside the
// panel replaces what it shows; what was clicked to open it stays in sight to its left.
import type { ModuleView, RunRowsView, TableView as TableData } from '@alpha/core/api'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { CardPage } from './CardPage.tsx'
import { ConnectionBeside } from './connect/ConnectionBeside.tsx'
import { FileView } from './FileView.tsx'
import { ItemPage } from './Items.tsx'
import { ModuleSetup } from './ModuleSetup.tsx'
import { linkBeside, type Opened, pageOf, splitBeside, withBeside } from './opened.ts'
import { People } from './People.tsx'
import { RowPage } from './RowPage.tsx'
import { BarMiddle } from './Shell.tsx'
import { StepBeside } from './StepPanel.tsx'
import { TableView } from './TableView.tsx'
import { Tasks } from './Tasks.tsx'
import { DayBeside } from './Today.tsx'
import { titleOf } from './table/values.ts'
import { List, Row } from './ui/list.tsx'
import { SidePanel } from './ui/side-panel.tsx'

// A click on a link to one of these kinds opens it beside the page, in the address; a ⌘-click on a
// link to any place in Alpha goes to its page here, not to a new window, which would hold no token.
export function useOpenBeside(): void {
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.shiftKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]')
      const href = a?.getAttribute('href')
      if (!a || !href) return
      if (e.metaKey || e.ctrlKey) {
        if (!href.startsWith('#')) return
        e.preventDefault()
        window.location.hash = href
        return
      }
      const { base } = splitBeside(window.location.hash)
      const opened = linkBeside(href, base)
      if (!opened) return
      e.preventDefault()
      const inside = !!a.closest('[data-beside]')
      window.location.hash = withBeside(base, opened)
      // what was clicked stays in sight, to the left of the panel it opened
      if (!inside) setTimeout(() => a.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 120)
    }
    document.addEventListener('click', click)
    return () => document.removeEventListener('click', click)
  }, [])
}

export function OpenedPanel({
  opened,
  version,
  width: start,
  onClose,
}: {
  opened: Opened
  version: number
  width: number // where it starts (room.ts besideWidth); the person may drag it
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [full, setFull] = useState<string | null>(null) // a page of its own the panel learns
  const [width, setWidth] = useState<number | null>(start)
  useEffect(() => {
    setName('')
    setFull(null)
  }, [opened.kind, opened.id])
  const page =
    opened.kind === 'row' ? (
      <RowPage id={opened.id} version={version} onPlace={(p) => setName(p?.title ?? '')} />
    ) : opened.kind === 'task' ? (
      <Tasks list="open" id={opened.id} version={version} onName={setName} />
    ) : opened.kind === 'run' || opened.kind === 'rule' ? (
      <ItemPage kind={opened.kind} id={opened.id} version={version} onName={setName} />
    ) : opened.kind === 'file' ? (
      <FileView
        place={{ hash: opened.id, sheet: null, cell: null, page: null, box: null, line: null }}
        onName={setName}
      />
    ) : opened.kind === 'rows' ? (
      <RowsBeside id={opened.id} version={version} onName={setName} />
    ) : opened.kind === 'ran' ? (
      <RanBeside id={opened.id} version={version} onName={setName} />
    ) : opened.kind === 'step' ? (
      <StepBeside id={opened.id} version={version} onName={setName} />
    ) : opened.kind === 'day' ? (
      <DayBeside version={version} onName={setName} onPage={setFull} />
    ) : opened.kind === 'connection' ? (
      <ConnectionBeside
        id={decodeURIComponent(opened.id)}
        version={version}
        onName={setName}
        onPage={setFull}
      />
    ) : opened.kind === 'card' ? (
      <CardPage id={opened.id} version={version} onName={setName} />
    ) : opened.kind === 'setup' ? (
      <SetupBeside id={opened.id} version={version} onName={setName} />
    ) : (
      <People kind="person" id={opened.id} version={version} net={null} onName={setName} />
    )
  return (
    <SidePanel
      title={name || '…'}
      onClose={onClose}
      full={full ?? pageOf(opened)}
      width={width}
      onWidth={setWidth}
    >
      {/* the page's switch stays in the window's bar: nothing here reaches it */}
      <BarMiddle value={null}>
        <div key={`${opened.kind}/${opened.id}`} data-beside className="h-full">
          {page}
        </div>
      </BarMiddle>
    </SidePanel>
  )
}

// The rows a figure counted, beside the page: their table, only those rows, with the line that
// says so and Show all.
function RowsBeside({
  id,
  version,
  onName,
}: {
  id: string // <table>:<row>,<row>
  version: number
  onName: (name: string) => void
}) {
  const [table, rows = ''] = id.split(':')
  const [data, setData] = useState<TableData | null>(null)
  useEffect(() => {
    if (version < 0) return
    api.get<TableData>(`/api/tables/${table}`).then(
      (d) => {
        setData(d)
        onName(d.name)
      },
      () => setData(null),
    )
  }, [table, version, onName])
  if (!data) return null
  return <TableView data={data} only={rows.split(',').filter(Boolean)} />
}

// What the rows a count of a step's run opens are, said over them.
// which of a run's rows these are, said in the table's showing line
const RAN_ARE: Record<string, string> = {
  added: 'the ones this run added',
  changed: 'the ones this run changed',
  done: 'the ones this run did',
  left: 'the ones this run never reached; its next run carries on with them',
  outcome: 'the ones this run marked',
  caught: 'the ones this line caught in this run',
}

// The rows a count of a workflow's step counted, beside the page: read from that step's run, never
// its words (rules W10). Those that failed each say why; the rest show in their table.
function RanBeside({
  id,
  version,
  onName,
}: {
  id: string // <run>:<of>[:<table, outcome or line>]
  version: number
  onName: (name: string) => void
}) {
  const [run, of = 'added', arg] = id.split(':')
  const [got, setGot] = useState<{ rows: RunRowsView; table: TableData | null } | null>(null)
  useEffect(() => {
    if (version < 0) return
    const q = new URLSearchParams({ of })
    if (arg) q.set(of === 'added' || of === 'changed' ? 'table' : 'name', decodeURIComponent(arg))
    api.get<RunRowsView>(`/api/runs/${run}/rows?${q}`).then(
      async (rows) => {
        const table = rows.table ? await api.get<TableData>(`/api/tables/${rows.table.id}`) : null
        setGot({ rows, table })
        onName(rows.table?.name ?? 'Rows')
      },
      () => setGot(null),
    )
  }, [run, of, arg, version, onName])
  if (!got) return null
  const { rows, table } = got
  const here = table ? rows.ids.filter((r) => table.rows.some((x) => x.id === r)) : []
  const gone = rows.ids.length - here.length
  const failed = Object.keys(rows.why).length > 0
  return (
    <div className="flex h-full flex-col">
      {(failed || gone > 0) && (
        <p className="px-4 pt-3 pb-2 text-ink-3 text-sm">
          {failed ? 'The rows this run could not do, each with why' : ''}
          {gone > 0
            ? `${failed ? '; ' : ''}${gone} of this run’s rows are gone from the table`
            : ''}
        </p>
      )}
      {!table || !here.length ? null : failed ? (
        <div className="px-4">
          <List>
            {here.map((r) => {
              const row = table.rows.find((x) => x.id === r)
              return (
                <Row
                  key={r}
                  title={
                    <a href={`#/row/${r}`} className="hover:underline">
                      {row ? titleOf(table.fields, row) : r}
                    </a>
                  }
                  sub={rows.why[r]}
                />
              )
            })}
          </List>
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <TableView
            data={table}
            only={here}
            onlyAre={`${RAN_ARE[of]}${of === 'outcome' && arg ? ` ${decodeURIComponent(arg)}` : ''}`}
          />
        </div>
      )}
    </div>
  )
}

// A module's Setup beside the page (an app card's Setup, on Home): the same as its Setup tab.
function SetupBeside({
  id,
  version,
  onName,
}: {
  id: string
  version: number
  onName: (name: string) => void
}) {
  const [m, setM] = useState<ModuleView | null>(null)
  const load = useCallback(() => {
    api.get<ModuleView>(`/api/modules/${id}`).then(
      (v) => {
        setM(v)
        onName(`${v.name} setup`)
      },
      () => setM(null),
    )
  }, [id, onName])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  return m ? (
    <div className="p-4">
      <ModuleSetup m={m} />
    </div>
  ) : null
}
