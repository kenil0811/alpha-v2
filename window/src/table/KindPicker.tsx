// How the rows are shown, and what that view goes by (a board's choice, a calendar's date, a
// chart's bars and what they add up, a map's place and colour), all in the one menu of its icon. The standard views are Table,
// Card and Calendar, with Board, Map and Form; each is offered when the table has what it needs.
// List and Chart are no longer offered, but a view saved as one still opens as it was; one saved as
// a timeline, dropped 20 Nov, opens as a table.
import type { FieldView, RowView, ViewConfig, ViewKind } from '@alpha/core/api'
import { type Place, placesOf } from '@alpha/core/places'
import {
  CalendarDays,
  ChartBarBig,
  ClipboardList,
  Kanban,
  LayoutGrid,
  List,
  MapPinned,
  Table2,
} from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { MenuItem, MenuLine, Popover, SubMenu } from '../ui/popover.tsx'

export const KINDS: { kind: ViewKind; words: string; icon: ReactNode }[] = [
  { kind: 'table', words: 'Table', icon: <Table2 className="size-3.5" /> },
  { kind: 'gallery', words: 'Gallery', icon: <LayoutGrid className="size-3.5" /> },
  { kind: 'calendar', words: 'Calendar', icon: <CalendarDays className="size-3.5" /> },
  { kind: 'board', words: 'Board', icon: <Kanban className="size-3.5" /> },
  { kind: 'map', words: 'Map', icon: <MapPinned className="size-3.5" /> },
  { kind: 'form', words: 'Form', icon: <ClipboardList className="size-3.5" /> },
  { kind: 'list', words: 'List', icon: <List className="size-3.5" /> },
  { kind: 'chart', words: 'Chart', icon: <ChartBarBig className="size-3.5" /> },
]

// what the picker offers: all but the last two, kept only to name a view saved as one
const OFFERED = KINDS.slice(0, 6)

export function KindPicker({
  fields,
  rows,
  config,
  onConfig,
}: {
  fields: FieldView[]
  rows: RowView[]
  config: ViewConfig
  onConfig: (c: ViewConfig) => void
}) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const choices = fields.filter(
    (f) => f.kind === 'choice' && !f.many && !f.summary && f.choices.length,
  )
  const dates = fields.filter((f) => f.kind === 'date')
  const numbers = fields.filter((f) => f.kind === 'number' || f.kind === 'money')
  const groupable = [...choices, ...fields.filter((f) => f.kind === 'text')]
  // where the rows are, from the columns' names and their values (T24)
  const places = placesOf(fields, (f) => rows.map((r) => r.values[f.slug]))
  const can = (k: ViewKind) =>
    k === 'map'
      ? places.length > 0
      : k === 'board'
        ? choices.length > 0
        : k === 'calendar'
          ? dates.length > 0
          : k === 'chart'
            ? choices.length > 0 || dates.length > 0
            : true
  // why a view can't show this table, said on the greyed line
  const why = (k: ViewKind) =>
    can(k)
      ? undefined
      : k === 'map'
        ? 'A map needs a latitude and a longitude, or a column of points. Ask Alpha to add them.'
        : k === 'board'
          ? 'A board needs a choice column. Ask Alpha to add one.'
          : k === 'chart'
            ? 'A chart needs a choice or a date column. Ask Alpha to add one.'
            : `A ${k} needs a date column. Ask Alpha to add one.`
  const current = KINDS.find((k) => k.kind === config.kind) ?? KINDS[0]
  // switching to a view that needs a field gives it one, as the core would
  // a calendar starts on the date most rows have; a board's columns and a chart's bars
  // are left to the person (the table shows Stage, or the first choice, until they choose)
  const switchTo = (kind: ViewKind) => {
    const next = { ...config, kind }
    if (kind === 'calendar' && !dates.some((f) => f.id === next.by)) {
      const filled = (f: FieldView) => rows.filter((r) => r.values[f.slug]).length
      next.by = [...dates].sort((a, b) => filled(b) - filled(a))[0]?.id ?? null
    }
    if (kind === 'map' && !places.some((p) => p.by === next.by && p.until === next.until)) {
      next.by = places[0]?.by ?? null
      next.until = places[0]?.until ?? null
    }
    onConfig(next)
  }
  // what the layout goes by, each a line of the menu with its choices beside: never a control in the
  // toolbar, where the lists would move as one layout is left for another
  const goesBy: { label: string; on: string; options: Goes[] }[] =
    config.kind === 'board'
      ? [
          {
            label: 'Columns',
            on: config.group ?? (choices.find((f) => f.name === 'Stage') ?? choices[0])?.id ?? '',
            options: choices.map((f) => ({
              id: f.id,
              words: f.name,
              // another field's columns: none of them hidden yet
              set: { group: f.id, folded: f.id === config.group ? config.folded : [] },
            })),
          },
        ]
      : config.kind === 'calendar'
        ? [
            {
              label: 'Date',
              on: config.by ?? '',
              options: dates.map((f) => ({ id: f.id, words: f.name, set: { by: f.id } })),
            },
          ]
        : config.kind === 'map'
          ? [
              {
                label: 'Place',
                on: placeId({ by: config.by ?? '', until: config.until }),
                options: places.map((p) => ({
                  id: placeId(p),
                  words: placeWords(fields, p),
                  set: { by: p.by, until: p.until },
                })),
              },
              {
                label: 'Colour',
                on: config.group ?? '',
                options: [
                  { id: '', words: 'No colour', set: { group: null } },
                  ...choices.map((f) => ({ id: f.id, words: f.name, set: { group: f.id } })),
                ],
              },
            ]
          : config.kind === 'chart'
            ? [
                {
                  label: 'Bars',
                  on:
                    config.group ??
                    config.by ??
                    (choices.find((f) => f.name === 'Stage') ?? choices[0])?.id ??
                    '',
                  options: [
                    ...groupable.map((f) => ({
                      id: f.id,
                      words: f.name,
                      set: { group: f.id, by: null },
                    })),
                    ...dates.map((f) => ({
                      id: f.id,
                      words: `Month of ${f.name}`,
                      set: { group: null, by: f.id },
                    })),
                  ],
                },
                {
                  label: 'Adds up',
                  on: config.measure ?? '',
                  options: [
                    { id: '', words: 'Rows', set: { measure: null } },
                    ...numbers.map((f) => ({ id: f.id, words: f.name, set: { measure: f.id } })),
                  ],
                },
              ]
            : []
  // one with nothing to choose between is not a line
  const lines = goesBy.filter((g) => g.options.length > 1)
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label={`View: ${current?.words}`}
        data-tip={`View: ${current?.words}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        // 28px from 4px in: its icon sits over the tick column's centre (T1)
        className="grid size-7 shrink-0 place-items-center rounded-md text-ink-2 hover:bg-hover hover:text-ink"
      >
        {current?.icon}
      </button>
      {/* compact, under the button's left edge, the ✓ after the name */}
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="min-w-0">
        {OFFERED.map((k) => (
          <MenuItem
            key={k.kind}
            tickAfter
            checked={k.kind === config.kind}
            reason={why(k.kind)}
            onClick={() => {
              setOpen(false)
              switchTo(k.kind)
            }}
          >
            <span className="text-ink-3">{k.icon}</span>
            {k.words}
          </MenuItem>
        ))}
        {lines.length > 0 && <MenuLine />}
        {lines.map((g) => (
          <SubMenu
            key={g.label}
            label={g.label}
            hint={g.options.find((o) => o.id === g.on)?.words ?? 'None'}
          >
            {g.options.map((o) => (
              <MenuItem
                key={o.id}
                checked={o.id === g.on}
                onClick={() => {
                  setOpen(false)
                  onConfig({ ...config, ...o.set })
                }}
              >
                {o.words}
              </MenuItem>
            ))}
          </SubMenu>
        ))}
      </Popover>
    </>
  )
}

// One thing a layout may go by, and what picking it leaves on the list.
interface Goes {
  id: string
  words: string
  set: Partial<ViewConfig>
}
const placeId = (p: Place) => `${p.by}-${p.until}`

// A map's place in words: "Site latitude and Site longitude", or the column of points.
export function placeWords(fields: FieldView[], p: Place): string {
  const name = (id: string | null) => fields.find((f) => f.id === id)?.name ?? ''
  return p.until ? `${name(p.by)} and ${name(p.until)}` : name(p.by)
}
