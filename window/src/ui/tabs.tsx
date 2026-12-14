// A screen's own pages: a pill switch in the bar, or, where the screen has no bar of its own (a
// page opened beside) or the tabs belong under a record's head, one row of tabs: every label in
// full, a table's row count beside its name, the chosen tab underlined in the accent; a row too
// long scrolls sideways, never folds a label to an icon or cuts it short. Tabs in a group (a row's
// tabs from one module, Books) sit together, a thin line between groups, the group's name in each
// one's tip.
import type { TableSummary } from '@alpha/core/api'
import { type DragEvent, type MouseEvent, type ReactNode, useRef } from 'react'
import { createPortal } from 'react-dom'
import { openLink } from '../opened.ts'
import { TableTab } from '../TableTab.tsx'
import { useBarSlot } from './bar-slot.tsx'
import { cn } from './cn.ts'
import { PillSwitch } from './pill-switch.tsx'
import { Roll } from './roll.tsx'
import { Steady } from './steady.tsx'
import type { TabKeeping } from './tab-order.ts'

export type Tab = {
  key: string
  href: string
  label: string
  sel: boolean
  icon?: ReactNode | undefined
  count?: number | undefined
  calls?: boolean | undefined // its count waits on the person: drawn as Needs you's
  table?: TableSummary | undefined // a table's tab: right-click and double-click rename and arrange it
  module?: string | undefined // the module whose header a table's tab is in
  onPick?: (() => void) | undefined // a tab kept on the page, not in the address
  onMenu?: ((at: { x: number; y: number }) => void) | undefined // its right-click: Pin, Unpin
  drag?: boolean // dragged to a new place among the others that drag (onMove)
  group?: string | null | undefined // the group it is in: a line before its first tab, its name in the tip
}

export function Tabs({
  label,
  tabs,
  keeping,
  under = false,
  onMove,
}: {
  label: string
  tabs: Tab[]
  keeping?: TabKeeping | undefined // a module's own: tabs dragged, hidden, shown again
  under?: boolean // the row under a record's head, even where the screen has a bar
  onMove?: (from: string, to: string) => void // a tab dropped on another's place
}) {
  const bar = useBarSlot()
  const dragged = useRef<string | null>(null)
  if (bar && !under)
    return createPortal(<PillSwitch label={label} tabs={tabs} keeping={keeping} />, bar)
  return (
    <div
      role="tablist"
      aria-label={label}
      className="scroll-quiet flex shrink-0 gap-0.5 overflow-x-auto overflow-y-hidden border-line border-b px-5 pt-1.5"
    >
      {tabs.map((t, i) => [
        i > 0 && (t.group ?? null) !== (tabs[i - 1]?.group ?? null) && (
          <span
            key={`group:${t.group}:${t.key}`}
            aria-hidden
            className="mx-1.5 my-2.5 w-px shrink-0 bg-line"
          />
        ),
        <Maybe key={t.key} tab={t}>
          {(on) => (
            <button
              type="button"
              {...on}
              role="tab"
              aria-selected={t.sel}
              data-href={t.href}
              {...(onMove && t.drag
                ? {
                    draggable: true,
                    onDragStart: () => {
                      dragged.current = t.key
                    },
                    onDragOver: (e: DragEvent) => {
                      if (dragged.current) e.preventDefault()
                    },
                    onDrop: (e: DragEvent) => {
                      e.preventDefault()
                      const from = dragged.current
                      dragged.current = null
                      if (from && from !== t.key) onMove(from, t.key)
                    },
                  }
                : {})}
              data-tip={t.group ?? undefined}
              onClick={(e) => (t.onPick ? t.onPick() : openLink(t.href, e))}
              {...(t.onMenu
                ? {
                    onContextMenu: (e: MouseEvent) => {
                      e.preventDefault()
                      t.onMenu?.({ x: e.clientX, y: e.clientY })
                    },
                  }
                : {})}
              className={cn(
                'flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-ink-2 text-md hover:text-ink',
                t.sel ? 'border-accent font-medium text-ink' : 'border-transparent',
              )}
            >
              {t.icon && <span className="text-ink-3">{t.icon}</span>}
              <Steady>{t.label}</Steady>
              {t.count !== undefined && (
                <Roll value={t.count} className="font-normal text-ink-3 text-xs" />
              )}
            </button>
          )}
        </Maybe>,
      ])}
    </div>
  )
}

// A tab that is a table takes its menu and rename; any other is its link as it was.
export function Maybe({
  tab,
  extra,
  children,
}: {
  tab: Tab
  extra?: ((close: () => void) => ReactNode) | undefined
  children: (on: object) => ReactNode
}) {
  // a fixed tab (People, Setup, a page, Settings' parts) has no menu; the browser's is not offered
  return tab.table ? (
    <TableTab table={tab.table} module={tab.module ?? ''} extra={extra}>
      {children}
    </TableTab>
  ) : (
    children({ onContextMenu: (e: MouseEvent) => e.preventDefault() })
  )
}
