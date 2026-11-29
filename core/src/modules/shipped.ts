// Agents that ship: Alpha's own, from core/agents/, and a kit's, from its agents/ folder (kit API
// 3). One comes in by its lasting key and changes only with its source, since the next update
// would undo a change made here (docs/rules.md G1), its instructions too: what the firm wants of a
// kit's agent is that agent's own How to work, which every update keeps (rules build step 4, call
// 6). Instructions the firm changed before that (G1 of 25 Nov) stay the firm's on a kit before api
// 4, the kit's new ones beside them; on the first update to api 4 they are handed back to the kit,
// the firm's kept beside, and the Chief of staff asked to keep the firm's changes as How to work
// (call 7). An update keeps what is the firm's: its memories, conversations, the files it kept
// itself, its How to work and the model the person picked (G2). One the firm deleted stays deleted.
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { readAgents, type ShippedAgent } from '@alpha/kit-sdk'
import { config } from '../config.ts'
import { type Agent, CHIEF } from '../world/agents/index.ts'
import { newId, one, run } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { syncAgentAutomations } from './automations.ts'
import { commitAll } from './git.ts'
import { walk } from './kits/read.ts'

export const ALPHA = 'alpha'
export const CORE_AGENTS = join(import.meta.dirname, '..', '..', 'agents')
export const BUILDER_KEY = 'module-builder'
// the files under files/ its source brought, so an update can take back what it drops
const SHIPPED = '.shipped.json'
const gone = (source: string, key: string) => `agent_gone:${source}:${key}`
// a kit agent whose instructions the firm changed, and where the kit's own then go
const own = (id: string) => `agent_own_instructions:${id}`
export const KIT_INSTRUCTIONS = 'AGENT.kit.md'
// the firm's own instructions of before, kept beside the kit's once they are handed back (call 7)
export const FIRM_INSTRUCTIONS = 'AGENT.firm.md'

export interface Source {
  id: string // ALPHA, or the kit's module id
  label: string // "Alpha", or the kit's name and version
  on: boolean // whether an automation it brings starts on
  api?: number // the kit API its kit was written for
}

export interface From {
  kind: 'alpha' | 'kit' | 'here'
  label: string // "Alpha", "Sourcing 0.2.0", "Made here"
  name: string | null // the kit's name, or Alpha
}

// Where an agent came from, as the person reads it.
export function fromOf(world: World, agent: Pick<Agent, 'source'> | undefined): From {
  if (!agent?.source) return { kind: 'here', label: 'Made here', name: null }
  if (agent.source === ALPHA) return { kind: 'alpha', label: 'Alpha', name: 'Alpha' }
  const k = one<{ kit: string; version: string }>(
    world.db,
    'SELECT kit, version FROM kits WHERE module_id = ?',
    agent.source,
  )
  return k
    ? { kind: 'kit', label: `${k.kit} ${k.version}`, name: k.kit }
    : { kind: 'here', label: 'Made here', name: null }
}

// The same, with the kit's module, as the window reads it; the Chief of staff is Alpha's.
export function fromView(world: World, a: Pick<Agent, 'source'> | undefined | 'chief') {
  if (a === 'chief')
    return { kind: 'alpha' as const, label: 'Alpha', name: 'Alpha', module: null as string | null }
  return { ...fromOf(world, a), module: a?.source && a.source !== ALPHA ? a.source : null }
}

// Why a shipped agent's definition cannot change here, or nothing for one made here. What the firm
// wants of a kit's agent is its own How to work, which every update keeps (call 6).
export function shippedRefusal(
  world: World,
  agent: Agent | undefined,
  _what: 'instructions' | 'all' = 'all',
): string | null {
  const from = fromOf(world, agent)
  if (!agent || from.kind === 'here') return null
  if (from.kind === 'kit')
    return `${agent.name} comes with ${from.name}, so its instructions, title, description, skills and automations change only with ${from.name}'s updates, which replace them as the kit writes them. Keep what the person wants of it as ${agent.name}'s own How to work (the rule tool, kind how_to_work, agent ${agent.name}), which every update keeps, saying where a line contradicts its instructions; or add to its memories, or make an agent of your own from it. Tell the person first that its instructions were not changed, and why, then what you did instead.`
  return `${agent.name} comes with ${from.name}, so its instructions, skills and automations change only with ${from.name}'s updates, which would undo a change made here. Add to it through its memories or How to work, or make an agent of your own from it. Tell the person first that ${agent.name}'s own instructions were not changed, and why, then what you did instead.`
}

export function refuseShipped(
  world: World,
  agent: Agent | undefined,
  what: 'instructions' | 'all' = 'all',
): void {
  const why = shippedRefusal(world, agent, what)
  if (why) throw new Refused(why)
}

// Whether the firm changed this kit agent's instructions: an update then leaves them.
export const ownInstructions = (world: World, id: string): boolean =>
  !!one(world.db, 'SELECT 1 FROM meta WHERE key = ?', own(id))

// Before the firm's first change to a kit agent's instructions: the kit's, as they stand, go beside
// them (AGENT.kit.md), and from now on the instructions are the firm's.
export function takeInstructions(world: World, agent: Agent): void {
  if (!agent.source || agent.source === ALPHA || ownInstructions(world, agent.id)) return
  const dir = world.agents.dirOf(agent.id)
  const now = join(dir, 'AGENT.md')
  if (existsSync(now)) copyFileSync(now, join(dir, KIT_INSTRUCTIONS))
  run(
    world.db,
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING',
    own(agent.id),
    agent.source,
  )
}

// Instructions the firm had made its own, handed back to the kit: the firm's go beside them (the
// agent's page shows them), the kit's as they stood go, and from now on an update replaces them.
// What the firm wrote, or none when its instructions were never its own.
function handBack(world: World, agent: Agent): string | null {
  if (!ownInstructions(world, agent.id)) return null
  const dir = world.agents.dirOf(agent.id)
  const firm = existsSync(join(dir, 'AGENT.md')) ? readFileSync(join(dir, 'AGENT.md'), 'utf8') : ''
  writeFileSync(join(dir, FIRM_INSTRUCTIONS), firm)
  rmSync(join(dir, KIT_INSTRUCTIONS), { force: true })
  forgetOwnInstructions(world, agent.id)
  return firm.trim()
}

// The firm's instructions of before, beside the kit's, or none.
export function firmInstructions(world: World, id: string): string | null {
  const f = join(world.agents.dirOf(id), FIRM_INSTRUCTIONS)
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : null
}

// The firm's instructions of before, removed from beside the kit's on the person's word.
export async function dropFirmInstructions(world: World, id: string, ctx: WriteCtx) {
  const agent = world.agents.get(id)
  if (!agent || firmInstructions(world, id) === null)
    throw new Refused('There are no earlier instructions to remove.')
  const dir = world.agents.dirOf(id)
  rmSync(join(dir, FIRM_INSTRUCTIONS), { force: true })
  const commit = await commitAll(dir, 'Removed the earlier instructions')
  world.line({
    actor: ctx.actor,
    kind: 'agent_changed',
    words: `Removed ${agent.name}'s earlier instructions, kept beside its kit's.`,
    data: { changed: id, ...(commit ? { commit, path: FIRM_INSTRUCTIONS } : {}) },
    user: ctx.user ?? null,
  })
}

// A deleted agent's mark goes with it.
export const forgetOwnInstructions = (world: World, id: string): void =>
  void run(world.db, 'DELETE FROM meta WHERE key = ?', own(id))

// The kit's own instructions for an agent whose instructions are the firm's, as its latest update
// brought them; none otherwise.
export function kitInstructions(world: World, id: string): string | null {
  if (!ownInstructions(world, id)) return null
  const f = join(world.agents.dirOf(id), KIT_INSTRUCTIONS)
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : null
}

// A shipped agent the firm deleted: remembered by its key, so its source does not bring it back.
export function markGone(world: World, agent: Agent): void {
  if (!agent.source || !agent.key) return
  run(
    world.db,
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING',
    gone(agent.source, agent.key),
    agent.id,
  )
}

// What a source's agents would clash with, before anything is installed: a name taken by an
// agent that is not this source's, refused in words naming both.
export function refuseClashes(world: World, root: string, source: string | null, label: string) {
  for (const a of readAgents(root)) {
    if (typeof a === 'string') throw new Refused(a)
    const known = source ? world.agents.shipped(source, a.key) : undefined
    const other = world.agents.byName(a.head.name)
    if (other && other.id !== known?.id)
      throw new Refused(
        `${label} brings an agent called ${a.head.name}, and ${other.name} is already here: rename yours first.`,
      )
  }
}

// Every agent a source carries, made or brought up to date; what happened, in words. The tasks it
// gave the Chief of staff (instructions handed back) go in handed, for the caller to start.
export async function keepShippedAgents(
  world: World,
  root: string,
  source: Source,
  ctx: WriteCtx,
  handed: string[] = [],
): Promise<string[]> {
  const said: string[] = []
  for (const a of readAgents(root)) {
    if (typeof a === 'string') throw new Refused(a)
    if (one(world.db, 'SELECT 1 FROM meta WHERE key = ?', gone(source.id, a.key))) continue
    const known = world.agents.shipped(source.id, a.key)
    const out = known
      ? await refresh(world, known, a, source, ctx, handed)
      : await bring(world, a, source, ctx)
    if (out) said.push(out)
  }
  return said
}

// Alpha's own agents, at every start: made where missing, brought up to date where changed.
export function keepAlphaAgents(world: World, ctx: WriteCtx, dir = CORE_AGENTS) {
  return keepShippedAgents(world, dir, { id: ALPHA, label: 'Alpha', on: true }, ctx)
}

function modelOf(model: string | undefined): string | null {
  if (!model) return null
  if (!config.models().agents.includes(model))
    throw new Refused(`${model} is not a model an agent can use.`)
  return model
}

async function bring(world: World, a: ShippedAgent, source: Source, ctx: WriteCtx) {
  if (world.agents.byName(a.head.name))
    throw new Refused(
      `${source.label} brings an agent called ${a.head.name}, and one is already here: rename yours first.`,
    )
  const agent = world.agents.add({
    id: newId('ag'),
    name: a.head.name,
    title: a.head.title,
    description: a.head.description,
    model: modelOf(a.head.model),
    madeBy: null,
    source: source.id,
    key: a.key,
  })
  const dir = copyIn(world, agent.id, a)
  syncAgentAutomations(world, agent.id, ctx.user ?? null, source.on ? 'on' : 'paused')
  const commit = await commitAll(dir, `From ${source.label}`)
  world.line({
    actor: ctx.actor,
    kind: 'agent_made',
    words: `${agent.name} came with ${source.label}: ${agent.title}.`,
    data: { made: agent.id, commit, source: source.id, key: a.key },
    user: ctx.user ?? null,
    turn: ctx.turn ?? null,
  })
  return `${agent.name} came with ${source.label}.`
}

async function refresh(
  world: World,
  known: Agent,
  a: ShippedAgent,
  source: Source,
  ctx: WriteCtx,
  handed: string[],
): Promise<string | null> {
  // the firm's own instructions of before, handed back to a kit on api 4: kept beside (call 7)
  const firm = (source.api ?? 0) >= 4 ? handBack(world, known) : null
  // its name follows the source unless that name is taken here; its model stays the person's
  const free =
    !world.agents.byName(a.head.name) || a.head.name.toLowerCase() === known.name.toLowerCase()
  world.agents.change(known.id, {
    ...(free ? { name: a.head.name } : {}),
    title: a.head.title,
    description: a.head.description,
  })
  // the firm's own instructions stay; the kit's new ones, if new, go beside them
  const was = kitInstructions(world, known.id)
  const dir = copyIn(world, known.id, a)
  const beside = was !== null && was !== a.instructions.trim()
  syncAgentAutomations(world, known.id, ctx.user ?? null, source.on ? 'on' : 'paused')
  const commit = await commitAll(dir, `From ${source.label}`)
  if (!commit) return null
  world.agents.touch(known.id)
  const name = free ? a.head.name : known.name
  if (firm !== null) {
    const task = world.tasks.add(
      {
        title: `Keep ${name}'s earlier instructions as its How to work`,
        notes: config.handingBack({
          name,
          kit: source.label,
          firm,
          kitInstructions: a.instructions.trim(),
        }),
        owner: { kind: 'alpha', id: CHIEF },
        on: { module: source.id },
      },
      ctx,
    )
    handed.push(task.id)
  }
  world.line({
    actor: ctx.actor,
    kind: 'agent_changed',
    words: beside
      ? `Updated ${name} from ${source.label}, keeping your own instructions; ${source.label}'s new ones are beside them, for the Chief of staff to bring in when you ask.`
      : firm !== null
        ? `Updated ${name} from ${source.label}: its instructions are the kit's again, yours from before kept beside them, and the Chief of staff asked to keep your changes as ${name}'s How to work.`
        : `Updated ${name} from ${source.label}.`,
    data: { changed: known.id, commit, source: source.id, key: a.key },
    user: ctx.user ?? null,
    turn: ctx.turn ?? null,
  })
  return beside
    ? `Updated ${name} from ${source.label}, keeping the firm's own instructions; ${source.label}'s new ones are beside them.`
    : `Updated ${name} from ${source.label}.`
}

// The source's instructions, skills, automations and the checks its automations run in place of what
// was there; under files/, what it brought before and dropped goes, and what the agent kept itself
// stays.
function copyIn(world: World, id: string, a: ShippedAgent): string {
  const dir = world.agents.dirOf(id)
  // instructions the firm changed are theirs: the kit's go beside them
  writeFileSync(
    join(dir, ownInstructions(world, id) ? KIT_INSTRUCTIONS : 'AGENT.md'),
    `${a.instructions}\n`,
  )
  for (const sub of ['skills', 'automations', 'checks']) {
    rmSync(join(dir, sub), { recursive: true, force: true })
    if (existsSync(join(a.dir, sub))) cpSync(join(a.dir, sub), join(dir, sub), { recursive: true })
  }
  const shipped = join(dir, SHIPPED)
  const was = existsSync(shipped) ? (JSON.parse(readFileSync(shipped, 'utf8')) as string[]) : []
  const from = join(a.dir, 'files')
  const now = existsSync(from) ? walk(from) : []
  for (const f of was) if (!now.includes(f)) rmSync(join(dir, 'files', f), { force: true })
  for (const f of now) {
    mkdirSync(dirname(join(dir, 'files', f)), { recursive: true })
    copyFileSync(join(from, f), join(dir, 'files', f))
  }
  writeFileSync(shipped, `${JSON.stringify(now)}\n`)
  return dir
}
