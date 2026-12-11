// A fix after Turn it on (Kenil, 11 Dec). Once a build is on, nothing of its module changes by
// that build through the doors: what its look at the real rows finds wrong, or what the person then
// asks for in its thread, is mended as any change is made. The module is copied into the build's
// draft again (draft-change.ts), the fix is made and proven there, and Ready says what changes; the
// person's Turn it on brings it in. The module runs as it is until then.
import type { Actor } from '../world/journal.ts'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'
import { builtFrom, draftDir, dropDraft, mendOf } from './build-draft.ts'
import { buildOf, cardsOf, DRAFT_WAY, READY, TURN_IT_ON } from './builds.ts'
import { stageChange } from './draft-change.ts'

const by = (world: World, turn: string | null | undefined) => {
  const task = buildOf(world, turn)
  const built = task ? builtFrom(world, task) : null
  const module = built ? world.shape.module(built) : undefined
  if (!task || !module || !cardsOf(world, task, READY).some((c) => c.answer === TURN_IT_ON))
    throw new Refused(
      'mend is for a build on New module once it is on, in its own thread. One that is not on yet is changed in its draft; a module no build of this thread made is changed by a build of its own (the person’s Change this module).',
    )
  return { task, module }
}

// A fix begun: the module copied into the build's draft, as a change's copy is.
export function startMend(
  world: World,
  turn: string | null | undefined,
  wrong: string,
  who: { actor: Actor; user: string },
): string {
  const { task, module } = by(world, turn)
  const words = wrong.trim()
  if (!words)
    throw new Refused(
      'Say what is wrong, or what they asked to change, in one line the person will read.',
    )
  const dir = draftDir(world, task)
  const under = mendOf(world, task)
  if (under)
    return `A fix is under way in this build's draft already (“${under.wrong}”): carry on there, ${dir}.`
  stageChange(world, task, module)
  world.line({
    actor: who.actor,
    kind: 'noted',
    words: `A fix to ${module.name}, made on a copy until their Turn it on: ${words}`,
    data: { build: task, mend: words, module: module.id },
    user: who.user,
    turn: turn ?? null,
    module: module.id,
  })
  return `Fix it in this build's draft, a copy of ${module.name} as it is now, yours to write: ${dir}. There: ${DRAFT_WAY} (module: ${module.name}). Its rows are not in the copy. Keep a test that would have caught it, check the draft, try each workflow you changed from start to end, and put Ready with every check of the brief again: it shows what changes, and their Turn it on brings it in. ${module.name} runs as it is until then, and nothing is deleted by a change: a field or a table the fix no longer needs stays, theirs to delete.`
}

// A fix dropped, on the person's word: the copy goes, its Ready with it, and the module is as it was.
export function dropMend(
  world: World,
  turn: string | null | undefined,
  who: { actor: Actor; user: string },
): string {
  const { task, module } = by(world, turn)
  const under = mendOf(world, task)
  if (!under) return 'No fix is under way in this build.'
  for (const c of cardsOf(world, task, READY).filter((x) => x.state === 'waiting'))
    world.cards.withdraw(c.id, who.actor, 'The fix was dropped.')
  dropDraft(world, task)
  world.line({
    actor: who.actor,
    kind: 'noted',
    words: `The fix to ${module.name} was dropped: ${under.wrong}`,
    data: { build: task, mend: '', module: module.id },
    user: who.user,
    turn: turn ?? null,
    module: module.id,
  })
  return `The fix is dropped and ${module.name} is as it was. Say so in a line and finish.`
}
