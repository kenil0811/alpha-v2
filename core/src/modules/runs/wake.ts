// An automation that wakes an agent: its script looks first, when it has one, and what it found goes
// to the agent as a task in a fresh thread. A look that finds nothing leaves a line in the history
// and costs nothing.
import { scheduledText } from '../../engine/ask-words.ts'
import {
  type Automation,
  agentName,
  cameDue,
  type Runs,
  scriptOfOne,
  whenWords,
} from '../automations.ts'
import type { AutomationRunner } from './runner.ts'
import type { RunFor, RunOutcome, RunPlace } from './types.ts'

// What a check answers: wake or no wake, and with wake what it found.
export function checkAnswer(result: unknown): { wake: boolean; found: unknown } | null {
  const r = result as { wake?: unknown; found?: unknown } | null
  return r && typeof r === 'object' && typeof r.wake === 'boolean'
    ? { wake: r.wake, found: r.found ?? null }
    : null
}

export const NOT_AN_ANSWER =
  'its check must return { wake: false }, or { wake: true, found: ... } with what it found'

// What the agent reported the last time, so a run can say what is new since.
function lastReport(
  runner: AutomationRunner,
  s: Automation,
  by: string,
): { at: string; words: string } | null {
  const t = runner.world.tasks.lastOfAutomation(s.id)
  const line =
    t &&
    runner.world
      .lines({ user: by, turnPrefix: `task:${t.id}:`, kinds: ['replied'], limit: 400 })
      .at(-1)
  return t && line ? { at: t.doneAt ?? line.at, words: line.words } : null
}

// A workflow's step that wakes its agent: its check (when it has one), what it does in its own
// words, and the run it belongs to. An agent's routine is its one step.
export interface WakeStep {
  parent?: string | null
  name?: string
  until?: number
  runs?: Runs | null
  does?: string[]
}

export async function wake(
  runner: AutomationRunner,
  s: Automation,
  place: RunPlace,
  who: RunFor | undefined,
  given: object,
  options: { asked?: boolean },
  step: WakeStep = {},
): Promise<RunOutcome> {
  const check = step.name ? (step.runs ?? null) : scriptOfOne(s)
  const at = { parent: step.parent ?? null, name: step.name ?? null }
  const agent = s.agent as string
  const by = s.by ?? runner.owner ?? who?.user ?? null
  const nowMs = Date.now()
  // read before its run moves the automation's last run on
  const due = options.asked ? null : cameDue(s.trigger, s.lastRunAt, nowMs)
  let found: unknown = 'filed' in given ? (given as { filed: unknown }).filed : null
  let id: string
  if (check) {
    const out = await runner.runScript(
      place,
      check.script,
      { ...(check.input ?? {}), ...given, lastRun: s.lastRunAt },
      s.name,
      s.id,
      { user: by, turn: who?.turn ?? null },
      undefined,
      { ...at, ...(step.until !== undefined ? { until: step.until } : {}) },
    )
    if (out.state !== 'ok') return out
    const said = checkAnswer(out.result)
    if (!said) {
      const words = `${s.name} did not finish: ${NOT_AN_ANSWER}.`
      runner.noteRun(out.id, words, {}, 'failed')
      return { ...out, state: 'failed', words }
    }
    if (!said.wake) {
      runner.noteRun(out.id, 'Nothing new.', { quiet: true })
      return { ...out, words: 'Nothing new.' }
    }
    found = said.found ?? found
    id = out.id
  } else id = runner.openRun(s, `${step.name ?? s.name} came due.`, at)
  if (runner.wakesNobody) {
    const words = `Would wake ${agent ? agentName(runner.world, agent) : 'its agent'}.`
    runner.noteRun(id, words, {})
    return { id, state: 'ok', words, result: null }
  }
  const person = by ? runner.world.user(by) : undefined
  if (!by || !person || !runner.give) {
    const words = `${s.name} could not start its agent: it has nobody to work for.`
    runner.noteRun(id, words, {}, 'failed')
    return { id, state: 'failed', words, result: null }
  }
  const file = runner.fileOf(s.id, place)
  // a step of several says which, and what it does, before the workflow's brief
  const many = !!step.name && (file?.steps.length ?? 1) > 1
  const task = runner.world.tasks.add(
    {
      title: many ? `${s.name}: ${step.name}` : s.name,
      owner: { kind: 'alpha', id: agent },
      on: s.module ? { module: s.module } : null,
    },
    { actor: { kind: 'automation', id: s.name }, user: by, run: id },
  )
  runner.world.tasks.markScheduled(
    task.id,
    s.id,
    scheduledText({
      name: s.name,
      when: whenWords(s.trigger),
      what: [many ? (step.does ?? []).join(' ') : '', file?.brief ?? '']
        .filter(Boolean)
        .join('\n\n'),
      found,
      due,
      nowMs,
      last: lastReport(runner, s, by),
      person: person.name,
    }),
  )
  runner.noteRun(id, `Woke ${agentName(runner.world, agent)}.`, { task: task.id })
  runner.give(by, task.id)
  return { id, state: 'ok', words: `${s.name} woke its agent.`, result: { task: task.id } }
}
