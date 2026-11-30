// A row's tabs in the table's side panel (tabs on every row, call 23): the same tabs its own page
// has, under its group's name, the person's hidden ones left out; Details first, which is the row
// itself. Only the tabs this row is about show, as the core says. A tab's page is drawn for this
// row, and drawn again when the world changes.
import type { ModuleView, RowTab } from '@alpha/core/api'
import { type ReactNode, useEffect, useState } from 'react'
import { api } from './api.ts'
import { NO_RECORD, useLayout } from './layout.ts'
import { MadeTab } from './MadeTab.tsx'
import { PageView } from './PageView.tsx'
import { Tabs } from './ui/tabs.tsx'

// the page a tab draws: its module's, or one named for it before the module lists it
const pageOf = (m: ModuleView, tab: RowTab, table: string) =>
  m.pages.find((p) => p.name === tab.page) ?? {
    name: tab.page,
    title: tab.title,
    front: false,
    record: table,
  }

export function RowTabs({
  row,
  table,
  version,
  children,
}: {
  row: string
  table: string // whose tabs the person keeps: the row's table
  version: number
  children: ReactNode // the row's own details
}) {
  const [tabs, setTabs] = useState<RowTab[]>([])
  const [modules, setModules] = useState<Record<string, ModuleView>>({})
  const [open, setOpen] = useState('details')
  const { layout } = useLayout()
  const away = (layout.records[table] ?? NO_RECORD).away ?? []
  useEffect(() => {
    if (version < 0) return
    api.get<RowTab[]>(`/api/rows/${row}/tabs`).then(
      async (t) => {
        setTabs(t)
        const ids = [...new Set(t.map((x) => x.module.id))]
        const got = await Promise.all(
          ids.map((m) => api.get<ModuleView>(`/api/modules/${m}`).catch(() => null)),
        )
        setModules(Object.fromEntries(got.flatMap((m) => (m ? [[m.id, m]] : []))))
      },
      () => setTabs([]),
    )
  }, [row, version])
  useEffect(() => setOpen('details'), [row])
  const shown = tabs.filter((t) => !away.includes(t.key))
  const tab = shown.find((t) => t.key === open)
  const m = tab && modules[tab.module.id]
  if (!shown.length) return <>{children}</>
  return (
    <>
      <div className="-mt-1 [&>[role=tablist]]:px-3">
        <Tabs
          under
          label="This row’s tabs"
          tabs={[
            {
              key: 'details',
              href: window.location.hash,
              label: 'Details',
              sel: !tab,
              onPick: () => setOpen('details'),
            },
            ...shown.map((t) => ({
              key: t.key,
              href: window.location.hash,
              label: t.title,
              group: t.group,
              sel: tab?.key === t.key,
              onPick: () => setOpen(t.key),
            })),
          ]}
        />
      </div>
      {tab && m ? (
        tab.maker && tab.id ? (
          <MadeTab
            // each tab and row its own: a version picked on one is never asked of another
            key={`${row}:${tab.id}`}
            row={row}
            table={table}
            tab={{ ...tab, id: tab.id }}
            m={m}
            page={pageOf(m, tab, table)}
            version={version}
            narrow
          />
        ) : (
          <PageView
            m={m}
            page={pageOf(m, tab, table)}
            version={version}
            record={row}
            rowTable={table}
          />
        )
      ) : (
        children
      )}
    </>
  )
}
