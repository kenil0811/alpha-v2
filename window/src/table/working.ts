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
  const { layout, change } = useLayout()
  return {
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

interface Working {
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

// Where a table opens: the first of the person's own order ('all' is All), else the core's default
// list, else All.
export function openOn(
  given: Pick<SavedView, 'id' | 'isDefault'>[],
  order: string[],
): string | null {
  const first = order[0]
  if (first === 'all') return null
  const named = given.find((v) => v.id === first)
  return (named ?? given.find((v) => v.isDefault))?.id ?? null
}

// `given` is the table's lists as they arrived, `views` the lists as they stand here (renamed,
// saved, removed). A table reached from the rail is first drawn as its frame, its name with no
// lists yet (`loading`): the list it opens on is picked when the table itself arrives, unless the
// person already has a working list here. Until then nothing is kept, so a frame never counts as
// a choice of All.
export function useWorkingList(
  key: string,
  given: SavedView[],
  views: SavedView[],
  loading: boolean,
  order: string[],
  view: ViewOf | undefined,
  blank: ViewConfig = BLANK,
) {
  const [viewId, setViewId] = useState<string | null>(() => {
    const was = stored(key)
    if (was && (was.view === null || given.some((v) => v.id === was.view))) return was.view
    return openOn(given, order)
  })
  const [config, setConfig] = useState<ViewConfig>(() => {
    const was = stored(key)
    return complete(
      drawing(
        viewId,
        was && was.view === viewId
          ? was.config
          : (views.find((v) => v.id === viewId)?.config ?? blank),
        view,
      ),
    )
  })
  const settled = useRef(stored(key) !== null)
  useEffect(() => {
    if (settled.current || loading) return
    settled.current = true
    const front = given.find((v) => v.id === openOn(given, order))
    if (!front) return
    setViewId(front.id)
    setConfig(complete(front.config))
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
