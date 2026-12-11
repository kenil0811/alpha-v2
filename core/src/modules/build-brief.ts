// A build's brief put on its card, and what the builder is told when the person answers a build's
// card (modules/builds.ts holds the build and its walls). The brief comes after a question about
// the work and something looked up; Build it makes the brief's steps the build's own and, for a new
// module, begins its draft (build-draft.ts).
import type { Card } from '../world/cards.ts'
import type { Actor } from '../world/journal.ts'
import { Refused } from '../world/kinds.ts'
import { refuseManaged } from '../world/maintained.ts'
import type { World } from '../world/world.ts'
import { type Brief, briefDetail, partOf } from './brief.ts'
import { hasDraft, startDraft } from './build-draft.ts'
import {
  agreedBefore,
  BRIEF,
  BUILD_IT,
  buildOf,
  cardsOf,
  changeOf,
  DRAFT_WAY,
  questionsOf,
  READY,
  TURN_IT_ON,
  turnOn,
} from './builds.ts'
import { stageChange } from './draft-change.ts'

// what counts as looking something up: the web, a site, the person's own files and connections
const RESEARCH = /^(WebSearch|WebFetch)$|__(look|browse|file)$|^mcp__(?!alpha__)/

// Whether a build has looked anything up yet, by its own steps.
function lookedUp(world: World, task: string): boolean {
  return world
    .lines({ turnPrefix: `task:${task}:`, kinds: ['call'], limit: 400 })
    .some((l) => RESEARCH.test((l.data as { tool?: string }).tool ?? ''))
}

// The brief, put to the person on one card answered Build it or in their own words; a newer brief
// takes the place of one still waiting. In a build Set up Alpha started the person already agreed,
// so it is kept as the build's brief without a card, and its steps made at once.
export function openBrief(
  world: World,
  turn: string | null | undefined,
  b: Brief,
  by: { actor: Actor; user: string },
): string {
  const task = buildOf(world, turn)
  if (!task)
    throw new Refused(
      'A brief is for a build on New module, in its own thread. Elsewhere, ask on a card as you would.',
    )
  if (!b.job.trim() || !b.name.trim()) throw new Refused('A brief names the module and its job.')
  // a managed module is changed only by a newer signed pack (rules M2): no brief for a change to it
  const changing = changeOf(world, task)
  if (changing) refuseManaged(world, changing, 'be changed by a build', by)
  if (!b.checks.some((c) => c.trim()))
    throw new Refused(
      'A brief says how we’ll know it works: each check a line the build will prove.',
    )
  if (!b.steps.some((x) => x.trim()))
    throw new Refused(
      'A brief says what will be built, in steps, each as the person will meet it (“a Report tab on each supplier”, “every morning at 7, read new invoices”).',
    )
  // the brief comes after the questions: none waiting, and at least one answered (Kenil's call B)
  const asked = questionsOf(world, task)
  const waiting = asked.find((c) => c.state === 'waiting')
  if (waiting)
    throw new Refused(
      `“${waiting.words}” waits for the person: the brief comes once they have answered it. End your turn.`,
    )
  // a change to a module that is there may need no question: its brief is the change, short
  const fresh = !agreedBefore(world, task) && !changeOf(world, task)
  if (fresh && !asked.some((c) => c.answer !== null))
    throw new Refused(
      'Ask about the work first: at least one question on a card, answered, before the brief (how it is done today, who does it, what goes wrong). One question at a time.',
    )
  // a new module is researched before its brief (Kenil, 2 Dec: "it needs to research more"): how
  // firms like theirs do this work, or a real sample of their own, said under found; and the brief
  // says what it knows and where each came from
  if (fresh && !lookedUp(world, task))
    throw new Refused(
      'Look it up first: search how firms like theirs do this work and what tends to go wrong, or open a real sample of their own (their mail, files, a site), then put what you found and where in found.',
    )
  if (fresh && !partOf(b.found))
    throw new Refused('Say under found what you looked up and found, and where.')
  if (fresh && !b.know?.length)
    throw new Refused(
      'Say what you know before the brief (know): who uses it, how the work is done today, where the data is, how often, what they decide from it, what working looks like, each with where it came from (you, found or assumed).',
    )
  // what it does by itself is drawn, each workflow as its steps, or said to be nothing (the
  // workflows design, call 12: the person corrects the flow before anything exists)
  if (!b.workflows)
    throw new Refused(
      'Draw what it does by itself (workflows): each workflow with when it starts and its steps in order, a short sentence each. Several sources of one kind are one step that reads a list, never a step or a workflow each; what follows in the same run is the next step. Give [] when nothing of it runs by itself.',
    )
  const unstarted = b.workflows.find((f) => !f.steps.length)
  if (unstarted)
    throw new Refused(
      `${unstarted.name} has no steps: say what it does, a step at a time, in order.`,
    )
  const brief: Brief = {
    ...b,
    checks: b.checks.map((c) => c.trim()).filter(Boolean),
    steps: b.steps.map((x) => x.trim()).filter(Boolean),
  }
  if (agreedBefore(world, task) && !cardsOf(world, task, BRIEF).length) {
    world.line({
      actor: by.actor,
      kind: 'noted',
      words: `The brief for ${brief.name}, agreed in Set up Alpha.`,
      data: { build: task, brief },
      user: by.user,
      turn: turn ?? null,
    })
    return `The person already said yes to this in Set up Alpha, so the brief is kept without a card. ${draftWords(world, task, brief.name)}${stepWords(world, task, makeSteps(world, task, brief, by))}`
  }
  for (const c of cardsOf(world, task, BRIEF).filter((x) => x.state === 'waiting'))
    world.cards.withdraw(c.id, by.actor, 'A newer brief takes its place.')
  const card = world.cards.open({
    kind: 'question',
    words: `The brief for ${brief.name}`,
    detail: briefDetail(brief),
    options: [BUILD_IT],
    call: { tool: BRIEF, input: { task, ...brief } },
    actor: by.actor,
    user: by.user,
    turn: turn ?? null,
  })
  return `The brief is on a card (${card.id}). Nothing is built before the person answers it Build it; their own words change it, and the changed brief goes on a new card.`
}

// The build's steps, made from its brief once it is agreed: each a step of the build's task, for
// Alpha, ticked as its check passes. A build has one set; a newer brief's replace those not begun.
function makeSteps(
  world: World,
  task: string,
  b: Brief,
  by: { actor: Actor; user: string },
): string[] {
  const ctx = { actor: by.actor, user: by.user }
  const old = world.tasks.list({ parent: task })
  const begun = old.filter((t) => t.state !== 'todo')
  const fresh = old.filter((t) => t.state === 'todo')
  if (fresh.length)
    world.tasks.remove(
      fresh.map((t) => t.id),
      ctx,
    )
  const have = new Set(begun.map((t) => t.title.toLowerCase()))
  for (const title of b.steps)
    if (!have.has(title.toLowerCase()))
      world.tasks.add({ title, parent: task, owner: { kind: 'alpha', id: null } }, ctx)
  return world.tasks.list({ parent: task }).map((t) => t.id)
}

// A build begins its draft at Build it, and is told where it is and how to work in it: a new
// module's with nothing in it yet, a change's a copy of the module as it is now (draft-change.ts).
function draftWords(world: World, task: string, name: string): string {
  const changing = changeOf(world, task)
  const module = changing ? world.shape.module(changing) : undefined
  if (changing) {
    if (!module) return ''
    try {
      const dir = stageChange(world, task, module)
      return `Change it in its draft, a copy of ${module.name} as it is now, yours to write: ${dir}. There: ${DRAFT_WAY} (module: ${module.name}). Its rows are not in the copy and are never yours to change before Turn it on: setup.yaml holds only rows the change adds. ${module.name} runs as it is until they press Turn it on, which brings the change in, so shape, keep, module set and writing rows are not for this build. `
    } catch (err) {
      if (!(err instanceof Refused)) throw err
      return `${err.message} Tell the person so, in a line. `
    }
  }
  const dir = startDraft(world, task, name.trim() || 'The module')
  return `Build it in its draft, a kit's folder that is yours to write: ${dir}. There: ${DRAFT_WAY} (module: its name). Nothing of it is in the person's Alpha until they press Turn it on, so shape, keep, module set and writing rows are not for this build. `
}

const stepWords = (world: World, task: string, ids: string[]) =>
  `The build's steps, in order: start each (task start) as you begin it, and mark it done (task done) when its check passes, so the person watches it go:\n${ids
    .map((id) => `- ${id}: ${world.tasks.get(id)?.title ?? ''}`)
    .join('\n')}`

// A build's card answered, by the window or on the person's words in their chat: Build it makes
// the build's steps, Turn it on switches on what it kept. What the builder is told beside the
// answer, or nothing for another card.
export function afterBuildAnswer(
  world: World,
  card: Card,
  user: string,
  tried: (id: string) => boolean,
): string | null {
  const tool = card.call?.tool
  if (tool !== BRIEF && tool !== READY) return null
  const input = card.call?.input as { task: string } & Brief
  const by = { actor: { kind: 'person' as const, id: user }, user }
  if (tool === BRIEF && card.answer === BUILD_IT)
    return `Build it now. ${draftWords(world, input.task, input.name)}${stepWords(world, input.task, makeSteps(world, input.task, input, by))}`
  if (tool === BRIEF)
    return 'Change the brief as they said, and put it on a new card: nothing is built before Build it.'
  // a draft goes in first (turn-on.ts), which says what it switched on
  if (card.answer === TURN_IT_ON && hasDraft(world, input.task)) return null
  if (card.answer === TURN_IT_ON)
    return `${turnOn(world, input.task, user, tried)} Say in a line what is on and when it first runs, and finish.`
  return 'Change what they said, prove it again, and put Ready on a new card.'
}
