// A workflow's run that waits on its agent's task goes on once the task ends, from the step after the
// one that woke it, handed what the agent did too.
import { all, now, one } from '../../world/db.ts'
import { OPEN } from '../../world/tasks/types.ts'
import { type Automation, automations } from '../automations.ts'
import { givenOn, onOf, sentIn } from './asks.ts'
import type { RowOut } from './rows.ts'
import type { AutomationRunner } from './runner.ts'
import { wakeFor } from './wake.ts'
import { didIn, end, goOn, type Kept, keep, keptOf } from './workflow.ts'
import { keepWrote, wroteIn } from './wrote.ts'

// What the steps before had added and changed, as the waiting run keeps it.
const handedOf = (k: Kept) => ({
  added: new Map(k.handed?.added ?? []),
  changed: new Map(k.handed?.changed ?? []),
})

// A run whose step's agent finished its task goes on from the next step: each tick looks.
export async function resumeWaiting(runner: AutomationRunner): Promise<void> {
  const world = runner.world
  for (const r of all<{ id: string; automation_id: string | null }>(
    world.db,
    "SELECT id, automation_id FROM runs WHERE parent IS NULL AND state = 'running' AND json_extract(data, '$.workflow.waiting') IS NOT NULL",
  )) {
    const k = keptOf(world, r.id)
    const task = k.waiting ? world.tasks.get(k.waiting.task) : undefined
    if (!k.waiting || (task && OPEN.includes(task.state))) continue
    const a = automations(world).find((x) => x.id === r.automation_id)
    const place = a ? runner.placeOf(a) : null
    const file = a && place ? runner.fileOf(a.id, place) : null
    if (!a || !place || !file) {
      end(
        runner,
        a ?? ({ name: 'A workflow', module: null } as Automation),
        r.id,
        'failed',
        'Its workflow is not there any more.',
      )
      continue
    }
    const said = `${a.name}'s agent finished its task.`
    const { waiting: _, ...rest } = k
    // what the agent wrote, kept on its step's run as on any step's
    const woke = file.steps[k.waiting.next - 1]
    const stepRun = one<{ id: string }>(
      world.db,
      "SELECT id FROM runs WHERE parent = ? AND json_extract(data, '$.task') = ?",
      r.id,
      k.waiting.task,
    )
    if (woke && stepRun)
      keepWrote(world, stepRun.id, wroteIn(world, [stepRun.id], k.waiting.task, woke))
    world.line({
      actor: { kind: 'automation', id: a.name },
      kind: 'run_step',
      words: said,
      run: r.id,
      module: a.module,
    })
    // the next row's form, when its step reads more than one: the run goes on waiting
    if (woke?.readsForm && k.waiting.more?.length) {
      const did = didIn(world, [], handedOf(k), k.waiting.task)
      const next = await wakeFor(runner, a, place, woke, k.waiting.more, {
        parent: r.id,
        who: { user: runner.owner, turn: null },
        given: {},
        options: { asked: true },
        until: Date.now() + file.budget.minutes * 60_000,
      })
      if (next.waiting) {
        const { next: after } = k.waiting
        keep(world, r.id, {
          ...rest,
          handed: { added: [...did.added], changed: [...did.changed] },
          waiting: {
            task: next.waiting,
            next: after,
            ...(next.more?.length ? { more: next.more } : {}),
          },
        })
        continue
      }
    }
    keep(world, r.id, rest)
    // on a row the person answered about, the steps after the agent's are handed it too (W17)
    const on = onOf(world, r.id)
    const given = on ? givenOn(world, on) : {}
    if (given.approved) given.sent = sentIn(world, k.waiting.task, given.approved as RowOut[])
    await goOn(
      runner,
      a,
      place,
      file,
      { user: runner.owner, turn: null },
      given,
      { asked: true },
      {
        id: r.id,
        start: k.waiting.next,
        did: didIn(world, [], handedOf(k), k.waiting.task),
        until: Date.now() + file.budget.minutes * 60_000,
        mark: k.mark ?? world.lastLineId(),
        left: [],
        ...(on ? { still: true, held: k.left ?? [] } : {}),
      },
    ).catch((err) =>
      end(
        runner,
        a,
        r.id,
        'failed',
        `${a.name} could not go on: ${err instanceof Error ? err.message : String(err)}`,
      ),
    )
  }
}
