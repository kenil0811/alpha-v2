// What a table marks beside each row's name: its open tasks, read for the table, kept apart from
// the table's own read; its discussion comes with the table (A8).
import { useEffect, useState } from 'react'
import { api } from '../api.ts'

export function useTaskCounts(data: { id: string }, kept: boolean): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({})
  useEffect(() => {
    if (kept) return
    api
      .get<Record<string, number>>(`/api/tables/${data.id}/tasks`)
      .then(setCounts, () => setCounts({}))
  }, [data, kept])
  return counts
}
