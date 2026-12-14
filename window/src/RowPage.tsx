// A row's own page, at #/row/<id>: the record page (RecordPage.tsx), its blocks the parts of the
// row's view, each drawn by RowBody alone (its fields across the top, its note, its files, its tasks,
// each part, what links to it, what Alpha knows). The bar holds the way back to its module and
// table. It comes again whenever the world changes.
import type {
  FieldView,
  ModuleView,
  RowAround,
  RowFileView,
  RowPageView,
  RowTab,
  RuleView,
  TasksView,
} from '@alpha/core/api'
import { useEffect, useState } from 'react'
import { api, isGone, Problem, wordsOf } from './api.ts'
import { DrawnTab } from './drawn/DrawnTab.tsx'
import { Flow } from './drawn/Flow.tsx'
import { RowHead } from './drawn/RowHead.tsx'
import { KeptVersions, useKeptVersions } from './KeptVersions.tsx'
import { MadeTab } from './MadeTab.tsx'
import { RowMemory } from './Memory.tsx'
import { PageView } from './PageView.tsx'
import { type Block, Framed, RecordPage } from './RecordPage.tsx'
import { TableName } from './table/context.ts'
import { RowBody } from './table/RowPanel.tsx'
import { show, sourceTip } from './table/values.ts'
import { Refusal } from './ui/act.tsx'
import { cn } from './ui/cn.ts'
import { Failed, Gone, useFailed } from './ui/failed.tsx'
import { PageTitle } from './ui/rename.tsx'
import { Waiting } from './ui/waiting.tsx'

export interface RowPlace {
  module: { id: string; name: string }
  table: { id: string; name: string }
  title: string
}

// what is around the row, counted for its blocks
interface Around {
  files: number
  tasks: number
  around: RowAround | null
  rules: RuleView[]
  tabs: RowTab[] // the tabs this row shows (tabs on every row), only the ones it is about
  modules: Record<string, ModuleView> // each tab's module, which its page is drawn in
}

export function RowPage({
  id,
  version,
  onPlace,
}: {
  id: string
  version: number
  onPlace: (p: RowPlace | null) => void
}) {
  const [view, setView] = useState<RowPageView | null | undefined>(undefined)
  const [problem, setProblem] = useState<string | null>(null)
  const kept = useKeptVersions(id, version)
  // what each made tab shows now, so Ask about this is about it (tabs on every row, step 4)
  const [shown, setShown] = useState<
    Record<string, { choice: Record<string, string>; version: string | null }>
  >({})
  const [near, setNear] = useState<Around | null>(null)
  const [details, setDetails] = useState(false) // a row with a flow, shown as any other
  // the core's refusal ("That row is not there.") is the page's answer; a core not answering is a
  // load that failed, with Retry
  const { failed, ok, fail } = useFailed()
  const [tries, setTries] = useState(0)
  useEffect(() => {
    void tries
    if (version < 0) return
    api
      .get<RowPageView>(`/api/rows/${id}`)
      .then(ok(setView), (e) => (isGone(e) ? setView(null) : fail(e)))
  }, [id, version, tries, ok, fail])
  const tableId = view?.table.id
  const moduleId = view?.table.module.id
  // ponytail: each block's RowBody asks again for what it draws; one row view from the core
  // (the proposal's Q3) would ask once
  useEffect(() => {
    if (!tableId || !moduleId || version < 0) return
    void Promise.all([
      api.get<RowFileView[]>(`/api/tables/${tableId}/rows/${id}/files`).catch(() => []),
      api.get<TasksView>(`/api/tasks?row=${id}`).catch(() => null),
      api.get<RowAround>(`/api/rows/${id}/around`).catch(() => null),
      api.get<RuleView[]>(`/api/rules?module=${encodeURIComponent(moduleId)}`).catch(() => []),
      api.get<RowTab[]>(`/api/rows/${id}/tabs`).catch(() => []),
    ]).then(async ([files, tasks, around, rules, tabs]) => {
      const ids = [...new Set(tabs.map((t) => t.module.id))]
      const got = await Promise.all(
        ids.map((m) => api.get<ModuleView>(`/api/modules/${m}`).catch(() => null)),
      )
      setNear({
        files: files.length,
        tasks: tasks?.lines.length ?? 0,
        around,
        rules: rules.filter((r) => !r.offAt),
        tabs,
        modules: Object.fromEntries(got.flatMap((m) => (m ? [[m.id, m]] : []))),
      })
    })
  }, [tableId, moduleId, id, version])
  useEffect(() => {
    onPlace(
      view
        ? {
            module: view.table.module,
            table: view.table,
            title: view.title,
          }
        : null,
    )
  }, [view, onPlace])
  if (view === undefined)
    return failed ? (
      <Failed className="p-6" words={failed} onRetry={() => setTries((t) => t + 1)} />
    ) : (
      <Waiting />
    )
  if (view === null) return <Gone what="This row" back={{ label: 'Home', href: '#/' }} />
  // its name is its first text field that holds one (as the core names a row), else the first
  const texts = view.fields.filter((f) => f.kind === 'text' && !f.summary)
  const named = texts.find((f) => view.row.values[f.slug]) ?? texts[0]
  const edit = (f: FieldView, value: unknown, grey?: 'accept' | 'reject') =>
    api.post(`/api/tables/${view.table.id}/rows/${id}`, { field: f.name, value, grey }).then(
      async () => {
        setProblem(null)
        setView(await api.get<RowPageView>(`/api/rows/${id}`))
        return true
      },
      (err: unknown) => {
        setProblem(wordsOf(err))
        return false
      },
    )
  // one part of the row's view, as a block draws it
  const part = (only: string, columns = false) => (
    <Framed>
      <RowBody
        page
        only={only}
        columns={columns}
        tableId={view.table.id}
        kinds={view.documents}
        row={view.row}
        fields={view.fields}
        names={view.names}
        onField={(slug) => {
          const f = view.fields.find((x) => x.slug === slug)
          window.location.hash = `#/table/${view.table.id}/${id}${f ? `?field=${encodeURIComponent(f.name)}` : ''}`
        }}
        onEdit={edit}
      />
    </Framed>
  )
  const around = near?.around
  const notes = view.fields.find((f) => f.kind === 'notes')
  const linked =
    (around?.links ?? []).reduce((n, l) => n + l.rows.length, 0) +
    (around?.mentions ?? []).reduce((n, m) => n + m.rows.length, 0)
  const known = view.fields.filter((f) => {
    const s = view.row.sources[f.slug]
    return (
      f.kind !== 'notes' &&
      s &&
      s.kind !== 'stated' &&
      s.kind !== 'computed' &&
      show(f, view.row.values[f.slug], view.names)
    )
  })
  // in sentences, never the values again (they are the properties above): where they came from
  // and when, which ones when not all of them, then the rules that hold here
  const froms = new Map<string, string[]>()
  for (const f of known) {
    const s = view.row.sources[f.slug]
    if (s) froms.set(sourceTip(s), [...(froms.get(sourceTip(s)) ?? []), f.name])
  }
  const knows = (all: boolean) => (
    <div className={cn('flex flex-col gap-3', !all && 'max-h-96 overflow-y-auto')}>
      <Framed>
        {[...froms].map(([from, names]) => (
          <p key={from} className="border-hair border-b px-4 py-2.5 text-md text-ink-2">
            {from}:{' '}
            {names.length === known.length
              ? 'every property above that holds a value.'
              : `${names.slice(0, -1).join(', ')}${names.length > 1 ? ' and ' : ''}${names.at(-1)}.`}
          </p>
        ))}
        {near?.rules.map((r) => (
          <p key={r.id} className="border-hair border-b px-4 py-2.5 text-md text-ink-2">
            {r.words}{' '}
            <span className="text-ink-3">
              ({r.kind === 'inferred' ? 'Alpha noticed' : 'you said'}, {r.where})
            </span>
          </p>
        ))}
      </Framed>
      {Object.values(view.row.sources).some((s) => s?.open) && part('read')}
    </div>
  )
  // the tabs this row shows: a module's page drawn for this row, in its own tab, never on Summary
  const pages: Block[] = (near?.tabs ?? []).flatMap((t): Block[] => {
    if (t.draws)
      return [
        {
          key: t.key,
          title: t.title,
          group: t.group,
          hideable: true,
          bare: true,
          waits: t.waits,
          calls: t.calls,
          holds: t.holds,
          full: (
            <DrawnTab key={`${id}:${t.id}`} row={id} tab={t} name={view.title} version={version} />
          ),
        },
      ]
    const m = near?.modules[t.module.id]
    const page = m?.pages.find((p) => p.name === t.page) ?? {
      name: t.page,
      title: t.title,
      front: false,
      record: view.table.id,
    }
    if (!m) return []
    // a page draws its own cards: never framed again (a card in a card)
    const drawn =
      t.maker && t.id ? (
        <MadeTab
          // each tab its own: a version picked on one is never asked of another
          key={`${id}:${t.id}`}
          row={id}
          table={view.table.id}
          tab={{ ...t, id: t.id }}
          m={m}
          page={page}
          version={version}
          onShown={(s) => setShown((was) => ({ ...was, [t.id as string]: s }))}
        />
      ) : (
        <PageView m={m} page={page} version={version} record={id} rowTable={view.table.id} />
      )
    const on = t.id ? shown[t.id] : undefined
    return [
      {
        key: t.key,
        title: t.title,
        group: t.group,
        hideable: true,
        full: drawn,
        // Ask about this, with a made tab open: that tab, as it shows now
        ...(t.id && t.maker
          ? {
              asks: {
                kind: 'tab' as const,
                row: id,
                tab: t.id,
                ...(on ? { choice: on.choice } : {}),
                ...(on?.version ? { version: on.version } : {}),
              },
            }
          : {}),
      },
    ]
  })
  const blocks: Block[] = [
    ...pages,
    // saved versions of tabs a kit's update dropped, kept with the row, read-only (step 6)
    ...(kept.length
      ? [
          {
            key: 'kept-versions',
            title: 'Kept versions',
            count: kept.length,
            short: <KeptVersions kept={kept} />,
            full: (
              <Framed>
                <KeptVersions kept={kept} />
              </Framed>
            ),
          },
        ]
      : []),
    ...(view.fit && view.row.fit
      ? [{ key: 'fit', title: 'How it fits', short: part('fit'), wide: true }]
      : []),
    {
      key: 'discussion',
      title: 'Discussion',
      about:
        'What was said on this row, oldest first. Type @ to mention someone; anyone can change or delete a line, and Logs keeps who did.',
      short: part('discussion'),
      wide: true,
    },
    ...(notes ? [{ key: 'notes', title: notes.name, short: part('notes'), wide: true }] : []),
    {
      key: 'memory',
      title: 'Memory',
      about:
        'Facts Alpha keeps about this row, which every agent reads whenever the row comes up. Settings › Memory has all of Alpha’s memory.',
      short: <RowMemory row={id} version={version} />,
    },
    ...(around?.parts ?? []).map((p) => ({
      key: `part:${p.table.id}`,
      title: p.table.name,
      count: p.count,
      short: part(`part:${p.table.id}`),
      full: part(`part:${p.table.id}`),
    })),
    {
      key: 'files',
      title: 'Files',
      about: 'Drop a file here to keep it on this row; Alpha reads it',
      short: part('files'),
      ...(near?.files ? { count: near.files, full: part('files') } : {}),
    },
    {
      key: 'tasks',
      title: 'Tasks',
      count: near?.tasks ?? 0,
      short: part('tasks'),
      full: part('tasks'),
    },
    {
      key: 'linked',
      title: 'Related',
      about: 'Rows that link to it, and notes that mention it',
      count: linked,
      short: part('linked'),
      full: part('linked'),
    },
    {
      key: 'knows',
      title: 'What Alpha knows',
      about:
        'Where the values above came from, what Alpha read, and the rules that hold here. A value you doubt: right-click it to clear it, or type your own.',
      count: froms.size + (near?.rules.length ?? 0),
      short: knows(false),
      full: knows(true),
    },
  ]
  const title = (
    <PageTitle
      name={view.title}
      className="truncate text-xl"
      rename={
        named
          ? (to) =>
              api
                .post(`/api/tables/${view.table.id}/rows/${id}`, {
                  field: named.name,
                  value: to,
                })
                .then(async () => setView(await api.get<RowPageView>(`/api/rows/${id}`)))
          : null
      }
    />
  )
  const held = { name: view.table.name, id: view.table.id, moves: view.moves, fit: view.fit }
  // a row the person goes through now: its steps one at a time, until they ask for all of it (R16)
  if (view.flow && !details)
    return (
      <TableName.Provider value={held}>
        {near ? (
          <Flow
            key={id}
            view={view}
            tabs={near.tabs}
            version={version}
            title={title}
            onDetails={() => setDetails(true)}
          />
        ) : (
          <Waiting />
        )}
      </TableName.Provider>
    )
  return (
    <TableName.Provider value={held}>
      <RecordPage
        scope={view.table.id}
        name={view.title}
        about={{ kind: 'row', row: view.row.id }}
        title={title}
        head={
          <>
            <Refusal words={problem} />
            <RowHead view={view} />
          </>
        }
        tabsFirst={view.opens === 'page'}
        properties={part('fields', true)}
        blocks={blocks}
      />
    </TableName.Provider>
  )
}
