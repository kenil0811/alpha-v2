// Turn it on runs what it switched on once, on the firm's real rows, straight away (Kenil, 2 Dec:
// "we need to try to fix and give a proper module"): a module whose figures an automation works
// out shows them at once, not at its next time. The person's Turn it on is their word for that
// run. Only what runs on its own does (a clock, a pattern, a row's change), never a row's button or
// a filed document, which wait for theirs; the builder then hears how each run went, to look at the
// real rows the brief's checks were about.
import { triggersOf } from '@alpha/kit-sdk'
import type { Card } from '../world/cards.ts'
import type { World } from '../world/world.ts'
import type { Automation } from './automations.ts'
import { buildAutomations, READY, TURN_IT_ON } from './builds.ts'

interface Runs {
  runAutomation(
    a: Automation,
    who?: { user: string; turn: string | null },
  ): Promise<{ state: string; words: string }>
}

export const isTurnOn = (c: Card): boolean => c.call?.tool === READY && c.answer === TURN_IT_ON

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
  for (const a of buildAutomations(world, task)) {
    const own = triggersOf(a.trigger).some((t) => 'every' in t || 'cron' in t || 'changes' in t)
    if (a.state !== 'on' || !a.steps.some((s) => s.runs) || !own) continue
    const out = await runner.runAutomation(a, { user, turn: null }).catch((err) => ({
      state: 'failed',
      words: err instanceof Error ? err.message : String(err),
    }))
    ran.push(`${a.name} (${out.state}): ${out.words}`)
  }
  return ran.length
    ? `Each ran once now, on the real rows: ${ran.join('; ')}. Look at the rows the brief's checks were about, and say in a line or two how they came out; mend what is wrong.`
    : ''
}
