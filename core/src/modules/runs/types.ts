// Runs: a run's outcome, who it is for, its row, a proposed task, a filing.

import type { ToolSays } from '../../connectors/acts.ts'
import { parse as fromJson } from '../../world/db.ts'

// The card that asks whether an automation that did not finish three times runs again or is left.
export const RUN_AGAIN = 'run_again'

export interface RunOutcome {
  id: string
  state: 'ok' | 'failed' | 'stopped'
  words: string
  result: unknown
  // a list worked row by row: each row's answer or why it failed, in order; none for a row not
  // reached; cut when its minutes ended before the last
  each?: { result: unknown; error: string | null }[]
  cut?: boolean
}

// Where a script runs from: a module, or an agent's folder (no module), where its script keeps to
// its own box.
// A connection's reads for a kit's script, the core's connector service behind them: the
// connections of a connector, and one read (never a change) through one of them.
export interface ConnectionReads {
  list(connector: string): {
    id: string
    account: string
    state: string
    lastReadAt: string | null
  }[]
  // asked as the person the run is for, or none (the firm's): a connection on a person's computer
  // answers only its own person (docs/rules.md, B1)
  read(
    connection: string,
    read: string,
    input: Record<string, unknown>,
    asker: string | null,
  ): Promise<unknown>
  // what a tool through it is before it runs (its effect, its words, whether it can be taken
  // back), and the act itself once the script API's gate allowed it (core plan A1); none where a
  // run acts on nothing (a try, a kit's test), which says what it would have done instead
  says?(connection: string, tool: string, input: Record<string, unknown>): Promise<ToolSays | null>
  act?(
    connection: string,
    tool: string,
    input: Record<string, unknown>,
    asker: string | null,
  ): Promise<{ result: unknown; undo: { kind: string; words: string | null } | null }>
}

export interface RunPlace {
  id: string | null
  name: string
  dir: string
  box?: string
}

export interface RunFor {
  user: string | null
  turn: string | null
}

export interface RunRow {
  id: string
  automation: string | null
  module: string | null
  startedAt: string
  endedAt: string | null
  state: 'running' | 'ok' | 'failed' | 'stopped'
  words: string | null
  tokens: number | null // the model's, when the run asked it to read something
  task: string | null // the task it woke an agent with
  quiet: boolean // its check found nothing
  parent: string | null // a step's run: its workflow's run
  step: string | null // the step it ran, by name
}

export const CHANGE_KINDS = ['wrote', 'changed', 'landed', 'removed', 'reverted']

// What a filing hands the automations waiting on one: each document read or put on a row since they
// last looked, with the rows it sits on.
export interface Filed {
  file: string
  name: string
  document: string
  kind: string // sheet, pdf, text
  rows: { table: string; row: string; kind: string | null }[]
}

export interface RunRowDb {
  id: string
  automation_id: string | null
  module_id: string | null
  started_at: string
  ended_at: string | null
  state: RunRow['state']
  words: string | null
  data: string
  parent: string | null
  step: string | null
}

export function toRun(r: RunRowDb): RunRow {
  return {
    id: r.id,
    automation: r.automation_id,
    module: r.module_id,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    state: r.state,
    words: r.words,
    tokens: fromJson<{ tokens?: number | null }>(r.data, {}).tokens ?? null,
    task: fromJson<{ task?: string | null }>(r.data, {}).task ?? null,
    quiet: fromJson<{ quiet?: boolean }>(r.data, {}).quiet === true,
    parent: r.parent ?? null,
    step: r.step ?? null,
  }
}
