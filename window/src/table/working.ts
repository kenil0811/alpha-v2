// The list a table is being worked in, and how it differs from that list as saved: kept for the
// session, so leaving the table and coming back finds it as it was.

import type { SavedView, ViewConfig, ViewKind, ViewOf } from '@alpha/core/api'
import { useEffect, useRef, useState } from 'react'
import { useLayout } from '../layout.ts'
import { BLANK, complete } from './engine.ts'

const NONE: string[] = [] // no order of the person's own yet; one array, so effects stay still

// The person's own order of a table's lists, and how they draw All, kept by the core table by
// table (ui-rules T1); a kit's start view until they pick one.
export function useKept(table: string, startView: ViewOf | null) {
  const { layout, change, ready = true } = useLayout()
  return {
    ready,
    order: layout.listOrder[table] ?? NONE,
    view: layout.viewOf[table] ?? startView ?? undefined,
    keepOrder: (ids: string[]) => change({ listOrder: { [table]: ids } }),
    // the person picks another view (`next`) over the list `was`: a change to a saved list, which
    // Save keeps; on All (`all`), kept as theirs
    pick: (was: ViewConfig, next: ViewConfig, list: ViewConfig, all: boolean) => {
      if (all) change({ viewOf: { [table]: viewOf(next) } })
      return switched(was, next, list)
    },
    // the core's word, when it differs from the window's: a list Alpha laid out for the person
    differs: (v: ViewOf) => JSON.stringify(v) !== JSON.stringify(layout.viewOf[table] ?? null),
    takeView: (v: ViewOf) => change({ viewOf: { [table]: v } }),
  }
}

// All, as a table opens with no list picked: a kept list may open in another layout (Permissions'
// rules as sentences).
export const blankFor = (kind?: ViewKind): ViewConfig => (kind ? { ...BLANK, kind } : BLANK)

// A saved list keeps its own view: its kind and what only that kind reads; All is drawn as the
// person last drew it. The group is a board's, map's or chart's own only; for a table it is the
// list's grouping of rows.
const GROUPS = ['board', 'map', 'chart']

export const viewOf = (c: ViewConfig): ViewOf => ({
  kind: c.kind,
  by: c.by,
  until: c.until,
  group: c.group,
  measure: c.measure,
})

// The person picks another view: leaving a board, map or chart, the rows go back to the saved
// list's own grouping (none when the list is itself a board), never the board's columns.
export function switched(was: ViewConfig, next: ViewConfig, list: ViewConfig): ViewConfig {
  return GROUPS.includes(was.kind) && !GROUPS.includes(next.kind)
    ? { ...next, group: GROUPS.includes(list.kind) ? null : list.group }
    : next
}

// A list as it opens: a saved list (`id`) as it was saved, in its own view; All drawn as the
// person last drew it (`v`), or as its kit says.
export const drawing = (id: string | null, c: ViewConfig, v: ViewOf | undefined): ViewConfig =>
  id ? c : drawnAs(c, v)

// `c` drawn the way `v` says; with no view kept, as `c` says (a list saved in another kind opens
// the table in it until the person picks a view)
export function drawnAs(c: ViewConfig, v: ViewOf | undefined): ViewConfig {
  if (!v) return c
  const { kind, by, until, measure } = v
  return { ...c, kind, by, until, measure, group: GROUPS.includes(kind) ? v.group : c.group }
}

// The core's view of the table for the person wins when it changed there: a list Alpha laid out
// for them opens as it was made (ui-rules T1).
export function useCoreView(
  mine: ReturnType<typeof useKept>,
  drawn: ViewOf | null,
  setConfig: (f: (c: ViewConfig) => ViewConfig) => void,
) {
  useEffect(() => {
    if (!drawn || !mine.differs(drawn)) return
    mine.takeView(drawn)
    setConfig((c) => complete(drawnAs(c, drawn)))
  }, [drawn])
}

export interface Working {
  view: string | null
  config: ViewConfig
}

function stored(key: string): Working | null {
  try {
    const s = sessionStorage.getItem(key)
    return s ? (JSON.parse(s) as Working) : null
  } catch {
    return null
  }
}

// A table's lists in their row: the person's own order first, then the rest as they were, the core's
// default before All (null) and the others in the order made. A list named All (All jobs) that
// keeps every row stands for All, in its place among the others.
const keepsAll = (c: ViewConfig) =>
  !c.filters.rules.length && !c.search && !c.rows.length && !c.away.length
type Listed = Pick<SavedView, 'id' | 'name' | 'isDefault'> & { config?: ViewConfig }
export function inOrder<V extends Listed>(views: V[], order: string[]): (V | null)[] {
  const idOf = (v: V | null) => v?.id ?? 'all'
  const mark = views.some((v) => v.isDefault)
  const whole = views.some((v) => /^all\b/i.test(v.name) && !!v.config && keepsAll(v.config))
  const old = [...(whole ? [] : [null]), ...views].sort(
    (a, b) => Number(b ? b.isDefault : !mark) - Number(a ? a.isDefault : !mark),
  )
  const named = order.flatMap((id) => old.filter((v) => idOf(v) === id))
  return [...named, ...old.filter((v) => !order.includes(idOf(v)))]
}

// Where a table opens: on the first of its row, always (Kenil, 14 Dec); null is All.
export const openOn = (given: Listed[], order: string[]): string | null =>
  inOrder(given, order)[0]?.id ?? null

// What was left open in a table is kept only for the way back from one of its rows: opened any other
// way (the rail, a tab, a link) it opens on its first list.
const KEPT = 'alpha.table.'
export const keptAt = (table: string) => `${KEPT}${table}`
export function forgetLists(but?: string): void {
  try {
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith(KEPT) && k !== but) sessionStorage.removeItem(k)
  } catch {
    // a private window kept nothing
  }
}
export const onRow = (hash: string) => /^#\/row\//.test(hash)

// The list a table is drawn in as it opens: the one left open in it on the way to a row, with what was
// changed there, while it is still one of the table's; else the first of its row.
export function opening(
  was: Working | null,
  given: SavedView[],
  order: string[],
  blank: ViewConfig = BLANK,
): Working {
  if (was && (was.view === null || given.some((v) => v.id === was.view))) return was
  const view = openOn(given, order)
  return { view, config: given.find((v) => v.id === view)?.config ?? blank }
}

// `given` is the table's lists as they arrived. A table is first drawn as its frame, its name with no
// lists yet (`loading`): the list it opens on is picked when the table itself arrives. Until then
// nothing is kept and nothing is settled, so a frame, which has no lists, never counts as a choice of
// All (Back from a row opened All, 14 Dec).
export function useWorkingList(
  key: string,
  given: SavedView[],
  coming: boolean,
  { order, view, ready }: Pick<ReturnType<typeof useKept>, 'order' | 'view' | 'ready'>,
  blank: ViewConfig = BLANK,
) {
  const loading = coming || !ready
  const opens = () => opening(stored(key), given, order, blank)
  const drawn = (w: Working) => complete(drawing(w.view, w.config, view))
  const [viewId, setViewId] = useState<string | null>(() => opens().view)
  const [config, setConfig] = useState<ViewConfig>(() => drawn(opens()))
  const settled = useRef(!loading)
  // left for anywhere but a row's page: the next time it opens on its first list
  useEffect(
    () => () => {
      if (!onRow(window.location.hash)) forgetLists()
    },
    [key],
  )
  useEffect(() => {
    if (settled.current || loading) return
    settled.current = true
    const w = opens()
    setViewId(w.view)
    setConfig(drawn(w))
  }, [loading, given, order, view])
  useEffect(() => {
    if (!settled.current) return
    try {
      sessionStorage.setItem(key, JSON.stringify({ view: viewId, config }))
    } catch {
      // a private window keeps nothing; the view still works
    }
  }, [key, viewId, config])
  return { viewId, setViewId, config, setConfig }
}
