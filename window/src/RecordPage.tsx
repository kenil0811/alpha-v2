// A record's page, the same for a row, a person and an organization: its head (its mark, a line
// naming what it is, its title, a line under it, Ask about this), then a row of tabs under the
// head: Summary first, then a tab for each block the person pinned there, kept per person for
// every record of its table (a tab's or a block heading's right-click: Pin to the tabs or Unpin,
// as the rail's Pin to top). Summary has the properties across the width, then each block's start;
// a block's All opens it whole, as a tab while it is open. A block that holds nothing shows nowhere.
// A tab on the row (tabs on every row) is always in the line, under its group's name, unless the
// person hid it: a right-click hides it, and any tab's right-click shows a hidden one again.

import type { SayAbout } from '@alpha/core/api'
import { Eye, EyeOff, MessageSquare, Pin, PinOff } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { askAbout } from './ask.ts'
import { NO_RECORD, useLayout } from './layout.ts'
import { InBar } from './ui/bar-slot.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { List } from './ui/list.tsx'
import { MenuItem, Popover } from './ui/popover.tsx'
import { Section } from './ui/section.tsx'
import { type Tab, Tabs } from './ui/tabs.tsx'

// One block: what every block of every record keeps to
export interface Block {
  key: string
  title: string
  about?: string
  count?: number // how many it holds; 0 is nothing, and the block shows nowhere
  short?: ReactNode // its start, on Summary; none: only its tab, always in the tab row (a module's page)
  full?: ReactNode // the whole of it, on its tab; none: Summary shows all of it, and it has no tab
  wide?: boolean // the whole width on Summary (the note)
  group?: string | null // a tab on the row: the group its module puts it in
  hideable?: boolean // a tab on the row: the person may hide it from their line
  asks?: SayAbout | undefined // a tab open: Ask about this is about it, as the person sees it
  bare?: boolean // it has a head of its own: no title over it
  waits?: number | undefined // how many questions on it wait for the person, beside its name
  calls?: boolean | undefined // it waits for the person: the page opens on it
  holds?: boolean | undefined // else on the first of these
}

export function RecordPage({
  scope,
  name,
  about,
  mark,
  title,
  under,
  head,
  properties,
  blocks,
  tabsFirst = false,
}: {
  scope: string // whose pins it keeps: the row's table id, or person or company
  name: string // its name, for Ask about this
  about: SayAbout // what Ask about this opens the assistant on: the row, or the person
  mark?: ReactNode
  title: ReactNode
  under?: ReactNode
  head?: ReactNode // what stays under the head on every tab (a refusal, This is you)
  properties: ReactNode
  blocks: Block[]
  // the work is done on its tabs: it opens on the first that waits for the person, else the first
  // of them, and Summary comes last, as Details
  tabsFirst?: boolean
}) {
  const [picked, setTab] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ key: string; x: number; y: number } | null>(null)
  // the person's own for every record of its table (or of People's, Organizations'), kept by the
  // core per person and table
  const { layout, change } = useLayout()
  const kept = layout.records[scope] ?? NO_RECORD
  const keep = (tabs: string[]) => change({ records: { [scope]: { ...kept, tabs } } })
  const pinned = (key: string) => kept.tabs.includes(key)
  const away = kept.away ?? []
  const hidden = blocks.filter((b) => b.hideable && away.includes(b.key))
  const shown = blocks.filter((b) => b.count !== 0 && !(b.hideable && away.includes(b.key)))
  const own = tabsFirst ? shown.filter((b) => b.full && !b.short) : []
  const tab =
    picked ?? (own.find((b) => b.calls) ?? own.find((b) => b.holds) ?? own[0])?.key ?? 'summary'
  const open = shown.find((b) => b.key === tab && b.full)
  // a module's page always has its tab; another block once pinned; in the order the person
  // dragged them to (kept in the pins), and one opened from its All while it is open
  const at = (b: Block) => kept.tabs.indexOf(b.key)
  const inTabs = shown
    .filter((b) => b.full && (!b.short || pinned(b.key)))
    .sort((a, b) => at(a) - at(b))
  const tabs = [...inTabs, ...(open?.short && !pinned(open.key) ? [open] : [])]
  const move = (from: string, to: string) => {
    const keys = inTabs.map((b) => b.key)
    const next = keys.filter((k) => k !== from)
    next.splice(next.indexOf(to) + (keys.indexOf(from) < keys.indexOf(to) ? 1 : 0), 0, from)
    keep(next)
  }
  const toggle = (key: string) =>
    keep(pinned(key) ? kept.tabs.filter((k) => k !== key) : [...kept.tabs, key])
  const hide = (key: string, on: boolean) => {
    change({
      records: {
        [scope]: { ...kept, away: on ? [...away, key] : away.filter((k) => k !== key) },
      },
    })
    if (on && tab === key) setTab('summary')
  }
  const menuOf = (key: string) => (at: { x: number; y: number }) => setMenu({ key, ...at })
  const here = window.location.hash
  const summary: Tab = {
    key: 'summary',
    href: here,
    label: 'Summary',
    sel: !open,
    onPick: () => setTab('summary'),
    ...(hidden.length ? { onMenu: menuOf('summary') } : {}),
  }
  const tabOf = (b: Block): Tab => ({
    key: b.key,
    href: here,
    label: b.title,
    count: b.waits || b.count,
    calls: !!b.waits,
    sel: open?.key === b.key,
    drag: inTabs.includes(b),
    group: b.group,
    onPick: () => setTab(b.key),
    ...(b.short || b.hideable || hidden.length ? { onMenu: menuOf(b.key) } : {}),
  })
  return (
    <div className="@container h-full overflow-y-auto">
      {/* its name is the bar's title, where a double-click renames it; the bar's way back has the
          path under it */}
      <InBar>{title}</InBar>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-8 pt-5 pb-12">
        {(mark || under) && (
          <div className="flex items-center gap-4">
            {mark}
            {under && <div className="min-w-0 flex-1 text-ink-2 text-md">{under}</div>}
          </div>
        )}
        {head}
        {/* the tabs, and Ask about this at the right of their line */}
        <div className="-mx-5 flex items-center gap-3 border-line border-b pr-5 [&>[role=tablist]]:flex-1 [&>[role=tablist]]:border-b-0">
          <Tabs
            under
            label={name}
            onMove={move}
            tabs={
              tabsFirst
                ? [...tabs.map(tabOf), { ...summary, label: 'Details' }]
                : [summary, ...tabs.map(tabOf)]
            }
          />
          <Button
            size="sm"
            onClick={() =>
              open?.asks ? askAbout(open.asks, `${name}, ${open.title}`) : askAbout(about, name)
            }
          >
            <MessageSquare className="size-3.5" />
            Ask about this
          </Button>
        </div>
        {open?.bare ? (
          open.full
        ) : open ? (
          <Section title={open.title} {...(open.about ? { about: open.about } : {})}>
            {open.full}
          </Section>
        ) : (
          <>
            {properties}
            <div className="grid items-start gap-x-8 gap-y-7 @3xl:grid-cols-2">
              {shown
                .filter((b) => b.short)
                .map((b) => (
                  // biome-ignore lint/a11y/noStaticElementInteractions: a block's right-click pins it; its tab's menu does too
                  <div
                    key={b.key}
                    className={cn('min-w-0', b.wide && '@3xl:col-span-2')}
                    onContextMenu={
                      b.full
                        ? (e) => {
                            if ((e.target as HTMLElement).closest('h3') === null) return
                            e.preventDefault()
                            menuOf(b.key)({ x: e.clientX, y: e.clientY })
                          }
                        : undefined
                    }
                  >
                    <Section
                      small
                      title={b.title}
                      {...(b.about ? { about: b.about } : {})}
                      action={
                        b.full ? (
                          <button
                            type="button"
                            onClick={() => setTab(b.key)}
                            className="text-accent text-sm hover:underline"
                          >
                            {b.count ? `All ${b.count}` : 'All'}
                          </button>
                        ) : undefined
                      }
                    >
                      {b.short}
                    </Section>
                  </div>
                ))}
            </div>
          </>
        )}
      </div>
      <Popover point={menu && { x: menu.x, y: menu.y }} open={!!menu} onClose={() => setMenu(null)}>
        {menu && blocks.find((b) => b.key === menu.key)?.short && (
          <MenuItem
            onClick={() => {
              toggle(menu.key)
              setMenu(null)
            }}
          >
            {pinned(menu.key) ? (
              <PinOff className="size-3.5 text-ink-3" />
            ) : (
              <Pin className="size-3.5 text-ink-3" />
            )}
            {pinned(menu.key) ? 'Unpin from the tabs' : 'Pin to the tabs'}
          </MenuItem>
        )}
        {menu && blocks.find((b) => b.key === menu.key)?.hideable && (
          <MenuItem
            onClick={() => {
              hide(menu.key, true)
              setMenu(null)
            }}
          >
            <EyeOff className="size-3.5 text-ink-3" />
            Hide this tab
          </MenuItem>
        )}
        {menu &&
          hidden.map((b) => (
            <MenuItem
              key={b.key}
              onClick={() => {
                hide(b.key, false)
                setMenu(null)
              }}
            >
              <Eye className="size-3.5 text-ink-3" />
              Show {b.title}
            </MenuItem>
          ))}
      </Popover>
    </div>
  )
}

// The frame a block's contents sit in: one border, never a card in a card
export function Framed({ children }: { children: ReactNode }) {
  return <List>{children}</List>
}
