// Every workflow, a module's workflows, and one workflow with the run asked for, as the window shows
// them (the workflows design, step 4); and the rows a count of a step's run opens, read from that
// run's own records, never its words (rules W10).
import { z } from 'zod'
import { automations, shownAutomations } from '../../modules/automations.ts'
import { caughtIn } from '../../modules/runs/caught.ts'
import { tableNamed } from '../../modules/runs/rows.ts'
import type { RunRowDb } from '../../modules/runs/types.ts'
import { didIn } from '../../modules/runs/workflow.ts'
import { wroteOf } from '../../modules/runs/wrote.ts'
import { one, parse } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import type { Ctx } from '../ctx.ts'
import { storyOf } from '../module-story.ts'
import type { ModuleStory } from '../module-story-types.ts'
import type { RunRowsView, WorkflowView } from '../workflow-types.ts'
import { fileOfWorkflow, rowsWorked, stepsOf, workflowView } from '../workflow-view.ts'

const Of = z.object({
  of: z.enum(['added', 'changed', 'done', 'failed', 'left', 'outcome', 'caught']),
  table: z.string().optional(), // added or changed: in this table alone
  name: z.string().optional(), // an outcome's name, or a line's key
})

export function registerWorkflows(ctx: Ctx): void {
  const { app, world } = ctx

  // Every workflow, Settings › Workflows: each module's in the rail's order, then the agents' own
  // routines.
  app.get('/api/workflows', async (): Promise<WorkflowView[]> => {
    const order = new Map(world.shape.modules().map((m, i) => [m.id, i]))
    const at = (module: string | null) => (module ? (order.get(module) ?? 0) : order.size)
    return shownAutomations(world)
      .sort((a, b) => at(a.module) - at(b.module))
      .map((a) => workflowView(world, a))
  })

  // what happens in a module, step by step, for its Setup
  app.get('/api/modules/:id/story', async (req): Promise<{ story: ModuleStory | null }> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const m = world.shape.module(id)
    if (!m) throw new Refused('That module is not there.', 'gone')
    return { story: storyOf(world, m) }
  })

  app.get('/api/modules/:id/workflows', async (req): Promise<WorkflowView[]> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    if (!world.shape.module(id)) throw new Refused('That module is not there.', 'gone')
    return shownAutomations(world, id).map((a) => workflowView(world, a))
  })

  // One workflow, with the run its steps show (its newest unless one is asked for) and as many
  // earlier runs as asked, ten at least.
  app.get('/api/workflows/:id', async (req): Promise<WorkflowView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const q = z
      .object({ run: z.string().optional(), runs: z.coerce.number().int().positive().optional() })
      .parse(req.query)
    const a = shownAutomations(world).find((x) => x.id === id)
    if (!a) throw new Refused('That workflow is not there.', 'gone')
    return workflowView(world, a, q)
  })

  app.get('/api/runs/:id/rows', async (req): Promise<RunRowsView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const q = Of.parse(req.query)
    const r = one<RunRowDb>(world.db, 'SELECT * FROM runs WHERE id = ?', id)
    const a = automations(world).find((x) => x.id === r?.automation_id)
    if (!r || !a) throw new Refused('That run is not there.', 'gone')
    const steps = stepsOf(a, fileOfWorkflow(world, a))
    const step = steps.find((s) => s.name === r.step) ?? (steps.length === 1 ? steps[0] : undefined)
    const d = parse<{ rows?: unknown; task?: string }>(r.data, {})
    const named = (name: string | null | undefined) => (name ? tableNamed(world, a, name) : null)
    // the rows, in the table the first of them is in, or the one the step names
    const out = (
      ids: string[],
      or: string | null | undefined,
      why: Record<string, string> = {},
    ) => {
      const t = (ids[0] ? world.records.tableOf(ids[0]) : undefined) ?? named(or)
      return { table: t ? { id: t.id, name: t.name } : null, ids, why }
    }
    if (q.of === 'added' || q.of === 'changed') {
      const did = didIn(world, [r.id], undefined, d.task)[q.of]
      return out(
        [...did].filter(([, t]) => !q.table || t === q.table).map(([row]) => row),
        q.table ? (world.shape.table(q.table)?.name ?? null) : step?.on,
      )
    }
    if (q.of === 'done' || q.of === 'failed' || q.of === 'left') {
      const ok = { done: true, failed: false, left: null }[q.of]
      const rows = (rowsWorked(d) ?? []).filter((x) => x.ok === ok)
      const why = Object.fromEntries(rows.flatMap((x) => (x.error ? [[x.id, x.error]] : [])))
      return out(
        rows.map((x) => x.id),
        step?.reads,
        why,
      )
    }
    if (!step || !q.name) throw new Refused('Say which outcome or which line.')
    if (q.of === 'outcome')
      return out(wroteOf(world, r.id, d.task ?? null, step).outcomes[q.name] ?? [], step.on)
    const lines = named(step.lines?.table)
    const line = lines ? world.records.byKey(lines.id, `text:${q.name}`) : undefined
    return out(line ? (caughtIn(world, r.id)[line] ?? []) : [], step.on)
  })
}
