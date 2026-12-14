// The table a screen shows: by name, for what inside it asks Alpha about the table (Add new… on a
// choice cell), and by id, for what inside it changes the table (a choice's ★ default). Given by
// the table's screen and a row's page, read where needed; a kept list has no id here.
import type { FitLines, RowMoveView } from '@alpha/core/api'
import { type ContextType, createContext, useContext } from 'react'

export const TableName = createContext<{
  name: string
  id: string | null
  // the buttons its automations put on each row (a row trigger), run on the row they are pressed on
  buttons?: { automation: string; label: string }[] | undefined
  // the workflows that read its rows one by one, the rows switched off, which they pass by, and
  // what each gave when last read
  switches?:
    | {
        by: string[]
        off: string[]
        reads: Record<string, { at: string; ok: boolean; words: string }>
      }
    | undefined
  moves?: RowMoveView[] | undefined // what a person does to a row in one press
  fit?: FitLines | undefined // the lines its rows are held to (T36)
} | null>(null)
type Named = NonNullable<ContextType<typeof TableName>>
// a table's screen gives its table; its own kept list has no id
export const tableNameOf = (t: Omit<Named, 'id'> & { id: string }, own: boolean): Named => ({
  name: t.name,
  id: own ? null : t.id,
  buttons: t.buttons,
  switches: t.switches,
  moves: t.moves,
  fit: t.fit,
})
export const useTableName = () => useContext(TableName)?.name ?? null
export const useTableId = () => useContext(TableName)?.id ?? null
export const useRowButtons = () => useContext(TableName)?.buttons ?? []
export const useFitLines = () => useContext(TableName)?.fit ?? null
export const useRowMoves = () => useContext(TableName)?.moves ?? []
export const useRowSwitches = () => useContext(TableName)?.switches ?? null
