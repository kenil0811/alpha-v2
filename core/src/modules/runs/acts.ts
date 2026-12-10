// A workflow's script acting (core plan A1): a write or a send through a connection of a connector
// its kit names (connections.act), and a row of its own put in the trash (rows.remove). Both are
// named in the workflow's effects, or refused before anything. An act through a connection meets
// the firm's boundaries as an agent's call does: a Never refuses it, an Ask first or a May holds as
// it says, and otherwise it asks on a card in the connector's own words; the step waits, and its run
// goes again on the yes (rule K3). Three unchanged yeses offer Always for that workflow and that
// tool. Each act is a line in Logs saying how it is undone, so Revert on the run takes it back where
// the connector can. A try and a kit's test act on nothing: they say what would have been done.
import { config } from '../../config.ts'
import { actThrough, saysThrough } from '../../connectors/acts.ts'
import { mcpName } from '../../connectors/names.ts'
import type { ConnectorService } from '../../connectors/service.ts'
import { decide, factsOf, type GateInput } from '../../gates/gates.ts'
import type { Card } from '../../world/cards.ts'
import { newId } from '../../world/db.ts'
import type { Actor } from '../../world/journal.ts'
import type { Covered } from '../../world/rules.ts'
import type { Table } from '../../world/shape/index.ts'
import type { User, World } from '../../world/world.ts'
import type { AutomationRunner } from './runner.ts'
import type { ConnectionReads, RunFor, RunPlace } from './types.ts'

// A kit's script's connections, the core's connector service behind them: a connector's
// connections, a read through one, and a write or a send on the gate's yes (main.ts, a journey).
export const connectionsOf = (connectors: ConnectorService, world: World): ConnectionReads => ({
  list: (connector) =>
    world.connections
      .list()
      .filter((k) => k.connector.toLowerCase() === connector.toLowerCase())
      .map((k) => ({ id: k.id, account: k.account, state: k.state, lastReadAt: k.lastSyncAt })),
  read: (id, read, input, asker) => connectors.readThrough(id, read, input, asker),
  says: (id, tool, input) => saysThrough(connectors, world, id, tool, input),
  act: (id, tool, input, asker) => actThrough(connectors, world, id, tool, input, asker),
})

// The card's call: which workflow acts, through which connection, with which tool and input.
export const SCRIPT_ACT = 'script_act'
interface ActCall {
  automation: string
  module: string | null
  connection: string
  connector: string
  title: string // the connector as the person knows it (Gmail)
  tool: string
  input: Record<string, unknown>
}

// What a yes and Always cover: that workflow's use of that tool, whatever it is given.
const coveredOf = (a: Pick<ActCall, 'automation' | 'module' | 'connector' | 'tool'>): Covered => ({
  action: `act:${a.connector}.${a.tool}`,
  automation: a.automation,
  module: a.module,
  place: {},
})
const sentence = (a: ActCall) => `${a.automation} may use ${a.title}'s ${a.tool} without asking`

// The person's answer on an act's card counts toward Always; with Always, it is given.
export function actAnswered(world: World, card: Card, always: boolean, user: User): void {
  if (card.call?.tool !== SCRIPT_ACT || (card.state !== 'yes' && card.state !== 'no')) return
  const a = card.call.input as ActCall
  const ctx = { actor: { kind: 'person', id: user.id } as Actor, user: user.id }
  world.rules.decided(
    coveredOf(a),
    { yes: card.state === 'yes', changed: false, card: card.id },
    ctx,
  )
  if (always && card.state === 'yes')
    world.rules.grant(coveredOf(a), sentence(a), { ...ctx, card: card.id })
}

// Always on an act's card, when three unchanged yeses have earned it.
export function actAlways(world: World, card: Card): string | null {
  if (card.call?.tool !== SCRIPT_ACT || card.state !== 'waiting') return null
  const a = card.call.input as ActCall
  return world.rules.offers(coveredOf(a)) ? `Always: ${sentence(a)}` : null
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

export function actCalls(d: {
  runner: AutomationRunner
  module: RunPlace
  label: string
  runId: string
  who: RunFor
  automationId: string | null
  actor: Actor
  refuse: (why: string) => never
  affecting: (call: string) => void
  looking: (what: string) => void
  usable: (connector: string) => string
  tableOf: (name: unknown) => Table
  writable: (t: Table) => Table
}) {
  const { runner, module, label, runId, who, automationId, actor, refuse } = d
  const world = runner.world
  return {
    'connections.list': async (p: Record<string, unknown>) => {
      const name = d.usable(String(p.connector ?? ''))
      return runner.connections?.list(name) ?? []
    },
    // a read through a connection: never a change, which the connector service refuses
    'connections.read': async (p: Record<string, unknown>) => {
      d.affecting('connections.read')
      const reads = runner.connections
      if (!reads) return refuse('No connection can be read where this runs.')
      const conn = world.connections.get(String(p.connection ?? ''))
      if (!conn) return refuse(`There is no connection ${String(p.connection)}.`)
      d.usable(conn.connector)
      const input = (p.input && typeof p.input === 'object' ? p.input : {}) as Record<
        string,
        unknown
      >
      return reads.read(conn.id, String(p.read ?? ''), input, who.user)
    },
    'connections.act': async (p: Record<string, unknown>) => {
      d.affecting('connections.act')
      d.looking('act through a connection')
      const acts = runner.connections
      if (!acts) return refuse('No connection can be acted through where this runs.')
      const conn = world.connections.get(String(p.connection ?? ''))
      if (!conn) return refuse(`There is no connection ${String(p.connection)}.`)
      d.usable(conn.connector)
      const tool = String(p.tool ?? '')
      const input = (p.input && typeof p.input === 'object' ? p.input : {}) as Record<
        string,
        unknown
      >
      // a try or a kit's test acts on nothing: what it would have done is said, and answered
      if (!acts.says || !acts.act) {
        world.line({
          actor,
          kind: 'run_step',
          words: `Would have used ${conn.connector}'s ${tool} (${conn.account}): a try acts on nothing.`,
          run: runId,
          module: module.id,
        })
        return { done: false, would: `${conn.connector}.${tool}` }
      }
      const says = await acts.says(conn.id, tool, input)
      if (!says) return refuse(`${conn.connector} has no ${tool}.`)
      // a read is a read, as connections.read would make it
      if (says.effect === 'read') return acts.read(conn.id, tool, input, who.user)
      const call: ActCall = {
        automation: label,
        module: module.id,
        connection: conn.id,
        connector: says.connector,
        title: says.title,
        tool,
        input,
      }
      // the connector's own words for what it is about to do, where it has them (a send); else
      // the tool by name, with what it is given beneath
      const preview = says.preview
        ? `Let ${label} ${lower(says.preview.words).replace(/\?$/, '')} through ${says.title} (${conn.account})?`
        : `Let ${label} use ${says.title}'s ${tool} (${conn.account})?`
      const given = Object.entries(input)
        .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
        .join('\n')
      const gate: GateInput = {
        call: { tool: SCRIPT_ACT, input: call },
        effect: says.effect as GateInput['effect'],
        named: `${says.connector}.${tool}`,
        preview,
        detail: says.preview?.detail ?? (given || null),
        yes: 'Yes',
        restsOn: [`a run of ${label}`],
        cannotUndo: says.final ? 'Once it is done, it cannot be taken back.' : null,
        actor,
        user: who.user,
        turn: who.turn,
        module: module.id,
        automation: automationId,
        onItsOwn: true,
        run: runId,
      }
      const lines = world.rules.judge(factsOf(gate))
      // a Never refuses it, an Ask first asks in its words: the gate says so and journals it
      if (lines.never || lines.ask) {
        const verdict = decide(world, gate)
        if (!verdict.pass)
          return refuse(
            verdict.card
              ? `${preview.replace(/\?$/, '')}: it waits for your yes on a card.`
              : verdict.reason,
          )
      } else if (!lines.may && !world.rules.covering(coveredOf(call))) {
        // on its own, every act asks first, and a yes lets that one act through
        if (!world.cards.useYes(gate.call, config.limits().yes_hours)) {
          world.cards.open({
            kind: 'permission',
            gate: 'leaves_world',
            options: ['Yes', 'Not now'],
            words: preview,
            detail: gate.detail ?? null,
            restsOn: gate.restsOn ?? [],
            cannotUndo: gate.cannotUndo ?? null,
            call: gate.call,
            actor,
            user: who.user,
            turn: who.turn,
            module: module.id,
            run: runId,
          })
          runner.notify()
          return refuse(`${preview.replace(/\?$/, '')}: it waits for your yes on a card.`)
        }
      }
      // the act, in Logs as an agent's call is: what was asked, then how it went and its undo
      const id = newId('k')
      world.line({
        actor,
        kind: 'call',
        words: `${says.title}: ${says.words}`,
        data: { tool: mcpName(says.connector, tool), input, call: id, effect: says.effect },
        run: runId,
        module: module.id,
      })
      try {
        const out = await acts.act(conn.id, tool, input, who.user)
        world.line({
          actor,
          kind: 'called',
          words: 'Done.',
          data: {
            call: id,
            ok: true,
            ...(out.undo
              ? {
                  undo: {
                    kind: out.undo.kind,
                    did: says.words,
                    words: out.undo.words,
                    result: out.result,
                  },
                }
              : {}),
          },
          run: runId,
          module: module.id,
        })
        runner.notify()
        return out.result ?? null
      } catch (err) {
        world.line({
          actor,
          kind: 'called',
          words: 'That step did not work.',
          data: { call: id, ok: false, error: err instanceof Error ? err.message : String(err) },
          run: runId,
          module: module.id,
        })
        throw err
      }
    },
    // a row of the module's own put in the trash for 30 days: Revert brings it back
    'rows.remove': async (p: Record<string, unknown>) => {
      d.affecting('rows.remove')
      const t = d.writable(d.tableOf(p.table))
      const id = String(p.row ?? p.id ?? '')
      const got = world.records.get(id)
      if (!got || got.table.id !== t.id) return refuse(`There is no row ${id} in ${t.name}.`)
      const name = world.rowName(t, got.record.values)
      const verdict = decide(world, {
        call: { tool: 'script_remove', input: { script: label, table: t.id, row: id } },
        effect: 'remove',
        preview: `Let ${label} put ${name} in ${t.name} in the trash?`,
        restsOn: [`a run of ${label}`],
        actor,
        user: who.user,
        turn: who.turn,
        module: t.module.id,
        table: t.id,
        automation: automationId,
        onItsOwn: true,
        run: runId,
      })
      if (!verdict.pass)
        return refuse(
          verdict.card ? `Removing ${name} waits for your yes on a card.` : verdict.reason,
        )
      world.records.remove(t.id, [id], { actor, run: runId })
      runner.notify()
      return null
    },
  }
}
