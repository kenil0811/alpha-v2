// A build on New module (step 3b): the flow the window draws, and Delete midway, on the person's
// word, with what it made or keeping it.
import { z } from 'zod'
import { whenWords } from '../../modules/automations.ts'
import { briefParts } from '../../modules/brief.ts'
import { builtFrom, dropDraft, hasDraft } from '../../modules/build-draft.ts'
import {
  buildParts,
  buildSpent,
  dropBuild,
  firstRuns,
  lastAlong,
} from '../../modules/build-view.ts'
import { buildAutomations, draftWorkflows, TURN_IT_ON } from '../../modules/builds.ts'
import { picturesOf } from '../../modules/draft-look.ts'
import { deleteModule } from '../../modules/remove.ts'
import { automationTried, workflowTried } from '../../modules/tried.ts'
import { Refused } from '../../world/kinds.ts'
import { isBuild } from '../../world/tasks/index.ts'
import type { Ctx } from '../ctx.ts'
import type { BuildView } from '../types.ts'

export function registerBuilds(ctx: Ctx): void {
  const { app, world, engine, user, options, live, asPerson } = ctx
  const { cardOut, lineOf } = ctx.views
  const buildOf = (id: string) => {
    const t = world.tasks.get(id)
    if (!t || !isBuild(t)) throw new Refused('That build is not there.')
    return t
  }

  app.get('/api/builds/:id', async (req): Promise<BuildView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const t = buildOf(id)
    const p = buildParts(world, t)
    // at work too while its Turn it on puts the draft in and runs it once
    const working =
      engine.busy(user, t.owner.id ?? undefined, t.id) ||
      (engine.turning(user) && !!p.ready && p.ready.card.answer === TURN_IT_ON)
    return {
      id: t.id,
      name: p.name,
      words: p.words,
      stage: p.stage,
      working,
      doing: working ? lastAlong(world, t.id) : null,
      spent: buildSpent(world, t.id),
      // it stopped with nothing for the person to answer: they may run it again
      // once it is on, the build is done: a closing turn cut short leaves nothing to run again
      stuck:
        p.stage !== 'on' &&
        !working &&
        t.state === 'waiting' &&
        !p.waiting &&
        p.brief?.card.state !== 'waiting' &&
        p.ready?.card.state !== 'waiting',
      looked: p.looked,
      asked: p.asked,
      card: p.waiting ? cardOut(p.waiting) : null,
      brief: p.brief
        ? {
            card: p.brief.card.id,
            waiting: p.brief.card.state === 'waiting',
            job: p.brief.job,
            parts: briefParts(p.brief),
            know: p.brief.know ?? [],
            checks: p.brief.checks ?? [],
          }
        : null,
      steps: world.tasks.children(t.id).map(lineOf),
      ready: p.ready
        ? {
            card: p.ready.card.id,
            waiting: p.ready.card.state === 'waiting',
            notDone: p.ready.not_done?.trim() || null,
            built: p.ready.built ?? [],
            checks: p.ready.checks ?? [],
            needs: p.ready.needs?.trim() || null,
            changes: p.ready.changes ?? [],
            kept: p.ready.kept ?? [],
            holds: p.ready.holds ?? [],
            assumed: p.ready.assumed ?? [],
            failing: p.ready.failing ?? [],
            pictures: picturesOf(world, t.id),
            // a draft not in yet shows its workflows as its files say them
            // a fix once it is on, the same: its workflows as its copy says them
            workflows: hasDraft(world, t.id)
              ? draftWorkflows(world, t.id).map((f) => ({
                  name: f.name,
                  starts: f.starts,
                  steps: f.steps.map((name) => ({ name })),
                  tried: f.tried,
                }))
              : buildAutomations(world, t.id).map((a) => ({
                  name: a.name,
                  starts: whenWords(a.trigger),
                  steps: a.steps.map((s) => ({ name: s.name })),
                  // a draft's were tried before it went in: its Turn it on switched on those
                  tried: builtFrom(world, t.id) ? a.state === 'on' : workflowTried(world, a.id),
                })),
            turnOn: p.ready.turnOn,
          }
        : null,
      made: p.made,
      draft: hasDraft(world, t.id),
      mend: p.mend,
      firstRuns: p.stage === 'on' ? firstRuns(world, t.id, p.ready?.card.decidedAt ?? null) : [],
    }
  })

  // Delete midway: the builder stops, then the build and its steps go; what it made goes too only
  // when the person says so (the owner's word, as deleting a module is).
  app.post('/api/builds/:id/delete', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { made } = z.object({ made: z.enum(['keep', 'delete']) }).parse(req.body)
    const t = buildOf(id)
    const modules = buildParts(world, t).made
    if (made === 'delete' && modules.length && user.role !== 'owner')
      throw new Refused('Only the owner can delete a module.')
    await engine.tasks.stop(user, id).catch(() => undefined)
    const gone: string[] = []
    if (made === 'delete')
      for (const m of modules) {
        if (!world.shape.module(m.id)) continue // went with the module it was inside
        await deleteModule(
          world,
          m.id,
          false,
          asPerson,
          options.platform ? (dir) => options.platform?.discard(dir) : undefined,
        )
        gone.push(m.name)
      }
    dropDraft(world, id) // a build in a draft leaves nothing else behind
    const words = dropBuild(world, id, asPerson, gone)
    live()
    return { words }
  })
}
