// A row's right-click where it is a card (a board, a gallery, a list, a calendar, a map): the row's
// lines of the grid's own menu (Open, Duplicate, Copy link, Delete), Delete asked first, so a card
// answers a right-click as its row does in the grid (ui-rules T6).
import type { RowView, TableView as TableData } from '@alpha/core/api'
import { type ReactNode, useState } from 'react'
import { api } from '../api.ts'
import { Confirm } from '../ui/dialog.tsx'
import { Popover } from '../ui/popover.tsx'
import { useGoes } from './goes.ts'
import { menuAsPage } from './page-click.ts'
import { RowMenu } from './RowMenu.tsx'
import { canType, rowsGone } from './values.ts'

// What a view calls on a card's right-click: the event, for where the menu opens, and the row (a
// map's point gives the browser's own event).
type Pointed = { clientX: number; clientY: number; preventDefault: () => void }
export type OnMenu = (e: Pointed, id: string) => void

// A row copied with what can be typed of it, and rows deleted, through the table's own write (which
// says a refusal in the views' line); a kept list's rows are copied and deleted on their own pages,
// and a table a connection fills deletes none.
export function rowActions(
  data: TableData,
  kept: boolean,
  write: (fn: () => Promise<unknown>) => Promise<boolean>,
): {
  duplicate: ((row: RowView) => Promise<boolean>) | undefined
  duplicateAll: ((rows: RowView[]) => Promise<boolean>) | undefined // the ticked rows, at once
  remove: ((rows: RowView[]) => Promise<boolean>) | undefined
} {
  const at = `/api/tables/${data.id}/rows`
  const typed = (r: RowView) =>
    Object.fromEntries(
      data.fields
        .filter((f) => canType(f) && r.values[f.slug] != null)
        .map((f) => [f.name, r.values[f.slug]]),
    )
  return {
    duplicate: kept
      ? undefined
      : (r) => write(() => api.post(`${at}/many`, { add: [{ values: typed(r) }] })),
    duplicateAll: kept
      ? undefined
      : (rs) => write(() => api.post(`${at}/many`, { add: rs.map((r) => ({ values: typed(r) })) })),
    remove:
      kept || data.mirror
        ? undefined
        : (rs) => write(() => api.post(`${at}/remove`, { rows: rs.map((r) => r.id) })),
  }
}

export function useCardMenu({
  tableId,
  rows,
  names,
  readOnly,
  onOpen,
  onDuplicate,
  onRemove,
}: {
  tableId: string
  rows: RowView[]
  names: Record<string, string>
  readOnly: boolean
  onOpen: (id: string) => void
  onDuplicate?: ((row: RowView) => Promise<boolean>) | undefined
  onRemove?: ((rows: RowView[]) => Promise<boolean>) | undefined
}): { onMenu: OnMenu; menu: ReactNode } {
  const [at, setAt] = useState<{ x: number; y: number; row: RowView } | null>(null)
  const [removing, setRemoving] = useState<RowView | null>(null)
  const goes = useGoes(tableId, removing ? [removing.id] : null)
  const onMenu: OnMenu = (e, id) => {
    const row = rows.find((r) => r.id === id)
    if (!row) return
    e.preventDefault()
    if (menuAsPage(id)) return
    setAt({ x: e.clientX, y: e.clientY, row })
  }
  const none = () => undefined
  const menu = (
    <>
      <Popover point={at && { x: at.x, y: at.y }} open={!!at} onClose={() => setAt(null)}>
        {at && (
          <RowMenu
            tableId={tableId}
            row={at.row}
            field={null}
            names={names}
            readOnly={readOnly}
            elsewhere={!onRemove}
            onDone={() => setAt(null)}
            onEdit={none}
            onClear={none}
            onSource={none}
            onHistory={none}
            onOpen={() => onOpen(at.row.id)}
            onDuplicate={onDuplicate && (() => void onDuplicate(at.row))}
            onRemove={() => setRemoving(at.row)}
          />
        )}
      </Popover>
      <Confirm
        open={!!removing}
        title="Delete this row?"
        yes="Delete"
        done={rowsGone(1)}
        onClose={() => setRemoving(null)}
        onYes={async () => !!removing && !!(await onRemove?.([removing]))}
      >
        {goes}
      </Confirm>
    </>
  )
  return { onMenu, menu }
}
