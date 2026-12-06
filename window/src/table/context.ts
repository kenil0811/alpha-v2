// The table a screen shows: by name, for what inside it asks Alpha about the table (Add new… on a
// choice cell), and by id, for what inside it changes the table (a choice's ★ default). Given by
// the table's screen and a row's page, read where needed; a kept list has no id here.
import { type ContextType, createContext, useContext } from 'react'

export const TableName = createContext<{
  name: string
  id: string | null
  // the buttons its automations put on each row (a row trigger), run on the row they are pressed on
  buttons?: { automation: string; label: string }[] | undefined
  // the workflows that read its rows one by one, and the rows switched off, which they pass by
  switches?: { by: string[]; off: string[] } | undefined
} | null>(null)
type Named = NonNullable<ContextType<typeof TableName>>
// a table's screen gives its table; its own kept list has no id
export const tableNameOf = (t: Omit<Named, 'id'> & { id: string }, own: boolean): Named => ({
  name: t.name,
  id: own ? null : t.id,
  buttons: t.buttons,
  switches: t.switches,
})
export const useTableName = () => useContext(TableName)?.name ?? null
export const useTableId = () => useContext(TableName)?.id ?? null
export const useRowButtons = () => useContext(TableName)?.buttons ?? []
export const useRowSwitches = () => useContext(TableName)?.switches ?? null
