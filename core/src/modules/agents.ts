// Making and changing agents: the row in the world, and the folder that holds its instructions
// (AGENT.md), skills and files. The folder is a git repository, so every change shows, and a change
// to its instructions or a skill can be undone.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { parse } from 'yaml'
import { config } from '../config.ts'
import { type Agent, CHIEF, CHIEF_CARD } from '../world/agents/index.ts'
import { newId, run } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { forgetMarks } from './agent-marks.ts'
import { agentAutomations, syncAgentAutomations } from './automations.ts'
import { commitAll, restoreFile } from './git.ts'
import { passRoutines } from './routines.ts'
import { isCode } from './scripts.ts'
import {
  ALPHA,
  BUILDER_KEY,
  forgetOwnInstructions,
  markGone,
  refuseShipped,
  takeInstructions,
} from './shipped.ts'

export const INSTRUCTIONS = 'AGENT.md'
const PLACES = ['skills/', 'files/']

export interface AgentDefinition {
  name?: string | undefined // to rename it
  title?: string | undefined
  description?: string | undefined
  instructions?: string | undefined
  model?: string | null | undefined
}

export function instructionsOf(world: World, id: string): string {
  const f = join(world.agents.dirOf(id), INSTRUCTIONS)
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : ''
}

export function modelOf(model: string | null | undefined): string | null | undefined {
  if (model === undefined || model === null) return model
  const known = config.models().agents
  if (!known.includes(model))
    throw new Refused(`${model} is not a model an agent can use: ${known.join(', ')}.`)
  return model
}

// Reserved so nothing else can be taken for the Chief of staff.
function nameOf(name: string): string {
  const n = name.trim()
  if (!n) throw new Refused('An agent needs a name.')
  if (/^chief( of staff)?$/i.test(n)) throw new Refused('The Chief of staff already has that name.')
  return n
}

// Who may change an agent: itself, or the Chief of staff. Only the Chief of staff makes one. One
// that shipped changes only with its source, whoever asks, but for a kit agent's instructions,
// which the Chief of staff (on the person's word) or the person changes, never an agent
// (docs/rules.md G1).
function mayChange(
  world: World,
  by: string | null,
  target: Agent | undefined,
  what: 'instructions' | 'all' = 'all',
): void {
  refuseShipped(world, target, by ? 'all' : what)
  if (!by) return
  if (!target) throw new Refused('Only the Chief of staff makes a new agent.')
  if (by !== target.id) throw new Refused('Only the Chief of staff changes another agent.')
}

// Makes the agent when no agent has that name, changes it when one does.
export async function keepAgent(
  world: World,
  name: string,
  def: AgentDefinition,
  ctx: WriteCtx,
  by: string | null, // the agent asking; none is the Chief of staff or a person
): Promise<string> {
  const known = world.agents.byName(name)
  // only its instructions, the rest given as it is: the part of a kit agent the firm may change
  const same = (v: string | undefined, now: string | undefined) => !v?.trim() || v.trim() === now
  const only =
    !!def.instructions?.trim() &&
    same(def.name, known?.name) &&
    same(def.title, known?.title) &&
    same(def.description, known?.description) &&
    (def.model === undefined || def.model === known?.model)
  mayChange(world, by, known, only ? 'instructions' : 'all')
  const model = modelOf(def.model)
  if (!known) {
    const title = def.title?.trim()
    const description = def.description?.trim()
    const instructions = def.instructions?.trim()
    if (!title || !description || !instructions)
      throw new Refused('A new agent needs a title, a description and its instructions.')
    const agent = world.agents.add({
      id: newId('ag'),
      name: nameOf(name),
      title,
      description,
      model: model ?? null,
      madeBy: ctx.user ?? null,
    })
    const dir = world.agents.dirOf(agent.id)
    writeFileSync(join(dir, INSTRUCTIONS), `${instructions}\n`)
    const commit = await commitAll(dir, `Made ${agent.name}`)
    world.line({
      actor: ctx.actor,
      kind: 'agent_made',
      words: `Made the agent ${agent.name}: ${title}.`,
      data: { made: agent.id, commit },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
    })
    return `${agent.name} is made. It starts on its next message.`
  }
  const renamed = def.name?.trim() ? nameOf(def.name) : undefined
  if (renamed && renamed.toLowerCase() !== known.name.toLowerCase() && world.agents.byName(renamed))
    throw new Refused(`An agent is already called ${renamed}.`)
  world.agents.change(known.id, {
    ...(renamed ? { name: renamed } : {}),
    ...(def.title?.trim() ? { title: def.title.trim() } : {}),
    ...(def.description?.trim() ? { description: def.description.trim() } : {}),
    ...(model !== undefined ? { model } : {}),
  })
  const dir = world.agents.dirOf(known.id)
  let commit: string | null = null
  if (def.instructions?.trim()) {
    // a kit agent's are the firm's from this change: its kit's go beside them
    takeInstructions(world, known)
    writeFileSync(join(dir, INSTRUCTIONS), `${def.instructions.trim()}\n`)
    commit = await commitAll(dir, 'Changed its instructions')
    if (commit) world.agents.touch(known.id)
  }
  world.line({
    actor: ctx.actor,
    kind: 'agent_changed',
    words: commit ? `Updated ${known.name}'s instructions.` : `Updated ${known.name}.`,
    data: { changed: known.id, ...(commit ? { commit, path: INSTRUCTIONS } : {}) },
    user: ctx.user ?? null,
    turn: ctx.turn ?? null,
  })
  return `${renamed ?? known.name} is updated. Its next message starts from this.`
}

// A skill or a file in the agent's own folder.
export async function keepAgentFile(
  world: World,
  name: string,
  path: string,
  content: string,
  ctx: WriteCtx,
  by: string | null,
): Promise<string> {
  const agent = name.trim() ? world.agents.byName(name) : undefined
  if (!agent) throw new Refused(`There is no agent called ${name}.`)
  // a shipped agent keeps files of its own under files/; the rest is its source's
  if (!/^files\//.test(normalize(path.trim()).replace(/^\.\//, ''))) mayChange(world, by, agent)
  else if (by && by !== agent.id)
    throw new Refused('Only the Chief of staff changes another agent.')
  const rel = normalize(path.trim()).replace(/^\.\//, '')
  if (
    rel.startsWith('/') ||
    rel.split('/').includes('..') ||
    rel.includes('/.git') ||
    !PLACES.some((p) => rel.startsWith(p) && rel.length > p.length)
  )
    throw new Refused(`An agent keeps files under ${PLACES.join(', ')}; ${path} is none of these.`)
  // its skills are how-tos, its craft; code is a module's script, or a routine's check
  if (rel.startsWith('skills/') && isCode(rel))
    throw new Refused(`An agent's skill is a how-to, never code: ${rel} is code.`)
  if (/^skills\/[^/]+\/SKILL\.md$/.test(rel)) {
    const front = /^---\n([\s\S]*?)\n---/.exec(content)
    const f = (front ? parse(front[1] as string) : null) as {
      name?: unknown
      description?: unknown
    } | null
    if (!f?.name || !f.description)
      throw new Refused(`${rel} needs front matter with a name and a description.`)
  }
  const dir = world.agents.dirOf(agent.id)
  const full = join(dir, rel)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
  const commit = await commitAll(dir, `Kept ${rel}`)
  const words = commit
    ? `Kept ${rel} in ${agent.name}'s folder.`
    : `${rel} was already kept as it is.`
  world.line({
    actor: ctx.actor,
    kind: 'agent_changed',
    words,
    data: { changed: agent.id, ...(commit ? { commit, path: rel } : {}) },
    user: ctx.user ?? null,
    turn: ctx.turn ?? null,
  })
  return words
}

// Undo of a change to its instructions or a skill: the file goes back to how it was before.
export async function undoAgentChange(
  world: World,
  id: string,
  commit: string,
  path: string,
  ctx: WriteCtx,
): Promise<string> {
  const agent = id === CHIEF ? CHIEF_CARD : world.agents.get(id)
  if (!agent) throw new Refused('That agent is not there.')
  const shipped = id === CHIEF ? undefined : world.agents.get(id)
  if (shipped) refuseShipped(world, shipped, path === INSTRUCTIONS ? 'instructions' : 'all')
  if (shipped && path === INSTRUCTIONS) takeInstructions(world, shipped)
  const dir = world.agents.dirOf(id)
  await restoreFile(dir, commit, path)
  const done = await commitAll(dir, `Undid a change to ${path}`)
  if (!done) throw new Refused('That change is already undone.')
  if (path === INSTRUCTIONS) world.agents.touch(id)
  if (path.startsWith('automations/')) syncAgentAutomations(world, id, ctx.user ?? null)
  const words = `Undid a change to ${agent.name}'s ${path === INSTRUCTIONS ? 'instructions' : path}.`
  world.line({
    actor: ctx.actor,
    kind: 'agent_changed',
    words,
    data: { changed: id, undid: commit, path },
    user: ctx.user ?? null,
    ...(id === CHIEF ? {} : { agent: id }),
  })
  return words
}

export function removeAgent(world: World, id: string, ctx: WriteCtx): void {
  if (id === CHIEF) throw new Refused('The Chief of staff is always here.')
  const agent = world.agents.get(id)
  if (!agent) throw new Refused('That agent is not there.')
  // what a module's automation woke it for goes to the Chief of staff, and so do the routines people
  // asked of an agent made here, still for them; a kit agent's routines are its kit's and go with it
  run(
    world.db,
    'UPDATE automations SET agent = ? WHERE agent = ? AND module_id IS NOT NULL',
    CHIEF,
    id,
  )
  const passed = agent.source ? [] : passRoutines(world, agent)
  for (const s of agentAutomations(world, id)) {
    run(world.db, 'UPDATE runs SET automation_id = NULL WHERE automation_id = ?', s.id)
    run(world.db, 'DELETE FROM automations WHERE id = ?', s.id)
    world.rules.removeScoped({ automation: { id: s.id, name: s.name } }, { actor: ctx.actor })
  }
  // its own boundaries go with it; the journal keeps them
  world.rules.removeScoped({ agent: id }, { actor: ctx.actor })
  // one that shipped stays deleted: its source does not bring it back
  markGone(world, agent)
  forgetMarks(world, id)
  forgetOwnInstructions(world, id)
  world.agents.remove(id)
  rmSync(world.agents.dirOf(id), { recursive: true, force: true })
  world.line({
    actor: ctx.actor,
    kind: 'agent_removed',
    words: `Deleted the agent ${agent.name}. Its conversations stay in Logs.${passed.length ? ` The Chief of staff now runs ${passed.length === 1 ? 'its routine' : 'its routines'} ${passed.join(', ')}.` : ''}`,
    data: { removed: id, ...(passed.length ? { passed } : {}) },
    user: ctx.user ?? null,
  })
}

// The Module builder's id while it is there: Alpha's own, by its key; none once the firm deleted it.
export function builderId(world: World): string | null {
  return world.agents.shipped(ALPHA, BUILDER_KEY)?.id ?? null
}
