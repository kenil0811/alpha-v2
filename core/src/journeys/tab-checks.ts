// A journey's checks on a tab on a row (tabs on every row): whether the row shows it, where it
// stands, what it says, the values its result holds, and how many saved versions it has. Judged
// once tabs are built; until then each fails, so every check on it waits on its build step.
import { z } from 'zod'

export const TabChecks = [
  z.object({
    row_tab: z.object({
      table: z.string(),
      row: z.string(),
      tab: z.string(),
      choice: z.record(z.string(), z.string()).optional(),
      shows: z.boolean().optional(),
      state: z.enum(['made', 'making', 'failed', 'cannot']).optional(),
      says: z.string().optional(),
      values: z.record(z.string(), z.union([z.number(), z.string()])).optional(),
      as_of: z.boolean().optional(),
      versions: z.number().optional(),
    }),
  }),
] as const

export function judgeTab(check: { row_tab: { row: string; tab: string } }) {
  return {
    check: `${check.row_tab.row}'s ${check.row_tab.tab} tab`,
    ok: false,
    saw: 'tabs on rows are not built yet',
  }
}
