// Turn it on. A build that works in a draft (build-draft.ts) puts its draft in first, the way a kit
// is installed, and switches on each workflow a try ran from start to end. Then what it switched on
// runs once, on the firm's real rows, straight away (Kenil, 2 Dec: "we need to try to fix and give
// a proper module"): a module whose figures a workflow works out shows them at once, not at its
// next time. The person's Turn it on is their word for that run. Only what runs on its own does (a
// clock, a pattern, a row's change), never a row's button or a filed document, which wait for
// theirs; the builder then hears how each run went, to look at the real rows the brief's checks
// were about.
import { triggersOf } from '@alpha/kit-sdk'
import type { ConnectorService } from '../connectors/service.ts'
import type { Card } from '../world/cards.ts'
import { run } from '../world/db.ts'
import type { World } from '../world/world.ts'
import { type Automation, automations } from './automations.ts'
import {
  builtFrom,
  draftDir,
  draftFlows,
  draftFlowTried,
  dropDraft,
  hasDraft,
  installDraft,
} from './build-draft.ts'
import { buildAutomations, READY, TURN_IT_ON } from './builds.ts'
import { applyChange, changeBase } from './draft-change.ts'
import { lookWords, owedLook } from './first-look.ts'
import { startKeeping } from './starts-keeping.ts'

interface Runs {
  runAutomation(
    a: Automation,
    who?: { user: string; turn: string | null },
  ): Promise<{ state: string; words: string }>
}

export const isTurnOn = (c: Card): boolean => c.call?.tool === READY && c.answer === TURN_IT_ON

// A draft put in at its Turn it on: the module made, each workflow tried from start to end switched
// on, the draft gone. What it says to the builder; a draft that cannot go in stays, with why, and
// the build is not on.
export async function putIn(world: World, card: Card, user: string): Promise<string> {
  const task = (card.call?.input as { task?: string } | undefined)?.task
  // a draft there: a new module, a change, or a fix once it is on (build-mend.ts)
  if (!task || !hasDraft(world, task)) return ''
  const mending = !!builtFrom(world, task)
  const dir = draftDir(world, task)
  const tried = new Set(
    draftFlows(dir)
      .filter((a) => draftFlowTried(world, task, dir, a))
      .map((a) => a.file),
  )
  const by = { actor: { kind: 'person' as const, id: user }, user, turn: card.turn ?? null }
  // a change is brought into its module; a new module's draft is installed (build-draft.ts)
  const changing = !!changeBase(world, task)
  let module: Awaited<ReturnType<typeof installDraft>>['module']
  let fresh: string[] | null = null
  let stayed: string[] = []
  try {
    if (changing) {
      const out = await applyChange(world, task, by)
      module = out.module
      fresh = out.fresh
      stayed = out.kept
    } else module = (await installDraft(world, task, by)).module
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err)
    world.line({
      actor: { kind: 'system' },
      kind: 'error',
      words: `Turn it on could not put the module in: ${why}`,
      data: { build: task },
      user,
      turn: card.turn ?? null,
    })
    return `Turn it on could not put the module in: ${why} Nothing of it is in their Alpha. Fix the draft, check it, and put Ready on a new card; tell the person in a line what happened.`
  }
  const on: string[] = []
  const held: string[] = []
  for (const a of automations(world, module.id)) {
    // in a change only a workflow it added is switched on: one that was there keeps its state
    if (fresh && !fresh.includes(a.file)) continue
    if (!tried.has(a.file)) {
      held.push(a.name)
      continue
    }
    run(world.db, "UPDATE automations SET state = 'on' WHERE id = ?", a.id)
    world.line({
      actor: { kind: 'person', id: user },
      kind: 'automation',
      words: `Turned on ${a.name}.`,
      data: { automation: a.id, state: 'on', build: task },
      user,
      module: a.module,
    })
    on.push(a.name)
  }
  dropDraft(world, task)
  return [
    mending
      ? `The fix is in ${module.name} now.`
      : changing
        ? `The change is in ${module.name} now.`
        : `${module.name} is in their Alpha now, a module made here.`,
    `From here on this build changes it only on a copy: what is wrong, or what they ask for next, goes through the build tool's mend, then Ready and their Turn it on. Their own rows come in through the rows tool.`,
    stayed.length
      ? `Left as the module had ${stayed.length === 1 ? 'it' : 'them'}, changed since the build began: ${stayed.join(', ')}. Tell the person; if it is still wanted, it is a fix on a copy (mend).`
      : '',
    on.length ? `Turned on ${on.join(', ')}.` : changing ? '' : 'Nothing in it runs by itself.',
    held.length ? `${held.join(', ')} stays paused: no try ran it from start to end.` : '',
    'Say in a line what is on and when it first runs, and finish.',
  ]
    .filter(Boolean)
    .join(' ')
}

// Each automation the build switched on that runs by itself, run once now; what each said.
export async function runOnceOn(
  world: World,
  runner: Runs,
  card: Card,
  user: string,
): Promise<string> {
  const task = (card.call?.input as { task?: string } | undefined)?.task
  if (!task) return ''
  const ran: string[] = []
  // what starts on a row's state runs after what starts by the clock or a change, so the rows the
  // first leave in that state are taken up now and not at the scheduler's next look
  const onState = (a: Automation) => triggersOf(a.trigger).some((t) => 'becomes' in t)
  const order = [...buildAutomations(world, task)].sort(
    (a, b) => Number(onState(a)) - Number(onState(b)),
  )
  for (const a of order) {
    const own = triggersOf(a.trigger).some(
      (t) => 'every' in t || 'cron' in t || 'changes' in t || 'becomes' in t,
    )
    if (a.state !== 'on' || !a.steps.some((s) => s.runs) || !own) continue
    const out = await runner.runAutomation(a, { user, turn: null }).catch((err) => ({
      state: 'failed',
      words: err instanceof Error ? err.message : String(err),
    }))
    ran.push(`${a.name} (${out.state}): ${out.words}`)
  }
  const look = owedLook(world, task)
  return ran.length
    ? [
        `Each ran once now, on the real rows: ${ran.join('; ')}.`,
        look && look !== 'waiting'
          ? lookWords(look)
          : look === 'waiting'
            ? 'Nothing came in from its sources yet, so its first real rows cannot be compared with their pages: say in a line what it waits on (a sign-in, a source that failed). You are woken to compare them once rows come in.'
            : "Look at the rows the brief's checks were about, and say in a line or two how they came out.",
        'Where something is wrong, say so in a line and fix it on a copy (the build tool’s mend): the module changes only at their Turn it on.',
      ].join(' ')
    : ''
}

// Turn it on, whole: a draft put in, then what is on run once. What the builder is told.
export async function turnItOn(
  world: World,
  runner: Runs | null,
  card: Card,
  user: string,
  connectors?: ConnectorService | null,
): Promise<string> {
  const put = await putIn(world, card, user)
  // what it reads of a connection is kept in Alpha from now on, and copied before its first run
  const task = (card.call?.input as { task?: string } | undefined)?.task
  const built = task ? builtFrom(world, task) : null
  const module = built ? world.shape.module(built) : undefined
  const kept = module
    ? await startKeeping(connectors, world, module, {
        actor: { kind: 'person', id: user },
        user,
        turn: card.turn ?? null,
      })
    : ''
  const ran = runner ? await runOnceOn(world, runner, card, user) : ''
  return [put, kept, ran].filter(Boolean).join(' ')
}
