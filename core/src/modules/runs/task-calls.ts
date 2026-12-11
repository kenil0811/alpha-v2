// A workflow's script giving the person a task (Kenil, 11 Dec, after his npm build): a run's own
// work, so a module's test can prove it (expect tasks), never an agent woken only to add it. The
// task is on a row of a table the kit may read where it is about one, and the same task still open
// on the same row is not added twice, so a run each morning gives it once.
import type { Actor } from '../../world/journal.ts'
import { Refused } from '../../world/kinds.ts'
import type { Table } from '../../world/shape/index.ts'
import type { AutomationRunner } from './runner.ts'
import type { RunFor, RunPlace } from './types.ts'

export function taskCalls({
  runner,
  module,
  who,
  actor,
  looking,
  readable,
  tableOf,
}: {
  runner: AutomationRunner
  module: RunPlace
  who: RunFor
  actor: Actor
  looking: (what: string) => void
  readable: (t: Table) => Table
  tableOf: (name: unknown) => Table
}) {
  return {
    'tasks.add': async (p: Record<string, unknown>) => {
      looking('add a task')
      const title = String(p.title ?? '').trim()
      if (!title) throw new Refused('tasks.add needs a title.')
      const about = p.about as { table?: unknown; row?: unknown } | undefined
      let on: { module: string; table: string; row: string } | null = null
      if (about) {
        const t = readable(tableOf(about.table))
        const row = String(about.row ?? '')
        if (!runner.world.records.list(t.id).some((r) => r.id === row))
          throw new Refused(`${t.name} has no row ${row} to put a task on.`)
        on = { module: t.module.id, table: t.id, row }
      }
      const priority = ['high', 'normal', 'low'].includes(String(p.priority))
        ? (String(p.priority) as 'high' | 'normal' | 'low')
        : 'normal'
      const there = runner.world.tasks
        .list({ open: true })
        .find(
          (k) =>
            k.title === title &&
            (on ? k.place.row === on.row : !k.place.row && k.place.module === module.id),
        )
      if (there) return { task: there.id, added: false }
      const owner = who.user ?? runner.owner
      const task = runner.world.tasks.add(
        {
          title,
          ...(p.due ? { due: String(p.due) } : {}),
          priority,
          ...(p.notes ? { notes: String(p.notes) } : {}),
          owner: { kind: 'person', id: owner },
          on: on ?? (module.id ? { module: module.id } : null),
        },
        { actor, user: owner },
      )
      return { task: task.id, added: true }
    },
  }
}
