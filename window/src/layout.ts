// How the person left the window: kept by Alpha per person, read once at start and
// changed through the core; every screen reads it here, never from the browser's storage.
import type { Layout, RecordKept } from '@alpha/core/api'
import { createContext, useContext } from 'react'

export const NO_LAYOUT: Layout = {
  railFolded: false,
  folded: [],
  hidden: [],
  pinned: [],
  railWidth: null,
  panel: null,
  assistant: 'open',
  pageSize: null,
  agent: null,
  listOrder: {},
  viewOf: {},
  tabs: {},
  records: {},
  cardWidth: {},
  cardPlace: {},
  chartLook: {},
}

export const LayoutContext = createContext<{
  layout: Layout
  change: (change: Partial<Layout>) => void
  // false while the person's own is on its way: a table waits for their order of its lists
  ready?: boolean
}>({ layout: NO_LAYOUT, change: () => undefined })

export const useLayout = () => useContext(LayoutContext)

// A record page kept as nothing yet: no property hidden, no block pinned as a tab.
export const NO_RECORD: RecordKept = { hidden: [], tabs: [] }
