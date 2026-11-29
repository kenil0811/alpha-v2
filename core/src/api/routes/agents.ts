// The firm's agents as the window reads them. Making and changing one happens
// in a conversation with the Chief of staff; here a person reads one, edits its memories, undoes a
// change to its instructions, and deletes it.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { config } from '../../config.ts'
import { skillsOf } from '../../engine/context.ts'
import { chatOpened } from '../../modules/agent-marks.ts'
import {
  builderId,
  instructionsOf,
  modelOf,
  removeAgent,
  undoAgentChange,
} from '../../modules/agents.ts'
import { agentAutomations, shownAutomations } from '../../modules/automations.ts'
import { moduleNetwork, removeHost } from '../../modules/runs/reach.ts'
import {
  dropFirmInstructions,
  firmInstructions,
  fromOf,
  fromView,
  refuseShipped,
} from '../../modules/shipped.ts'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import { Refused } from '../../world/kinds.ts'
import { STATE_WORDS } from '../../world/tasks/index.ts'
import type { Ctx } from '../ctx.ts'
import type { AgentDetail, AgentView, MemoryView } from '../types.ts'
import { automationOut } from './automations.ts'

export function registerAgents(ctx: Ctx): void {
  const { app, world, engine, user } = ctx
  const person = () => ({ actor: { kind: 'person' as const, id: user.id }, user: user.id })
  const live = () => engine.events.emit('event', { type: 'lines', user: user.id })

  const running = (id: string) => world.agents.modelOf(id) ?? config.models().desk
  const chief = (): AgentView => ({
    ...CHIEF_CARD,
    model: running(CHIEF),
    chief: true,
    from: fromView(world, 'chief'),
  })
  const known = (id: string) => {
    if (id !== CHIEF && !world.agents.get(id)) throw new Refused('That agent is not there.', 'gone')
  }
  const tasksOf = (id: string) =>
    world.tasks
      .list({ owner: { kind: 'alpha', id } })
      // an automation's finished runs are on the automation, not here
      .filter((t) => !t.automation || t.state === 'doing' || t.state === 'waiting')
      .slice(0, 20)
      .map((t) => ({ id: t.id, title: t.title, state: STATE_WORDS[t.state] }))
  const automationsOf = (id: string) =>
    agentAutomations(world, id).map((s) => automationOut(world, engine.hands?.runner, s))
  // the modules' automations that wake it, each with its module
  const wokenBy = (id: string): AgentDetail['wokenBy'] =>
    shownAutomations(world).flatMap((s) => {
      const m = s.module && s.agent === id ? world.shape.module(s.module) : null
      return m ? [{ id: s.id, name: s.name, module: { id: m.id, name: m.name } }] : []
    })
  // an agent's folder as its scripts' place, where its list of sites is kept
  const placeOf = (id: string) => ({
    id: null,
    name: id === CHIEF ? CHIEF_CARD.name : (world.agents.get(id)?.name ?? id),
    dir: world.agents.dirOf(id),
  })
  const sitesOf = (id: string) => moduleNetwork(placeOf(id))
  const memoriesOf = (id: string): MemoryView[] =>
    world.memories.list(id, user.id).map((m) => ({
      id: m.id,
      text: m.text,
      essential: m.essential,
      yours: m.origin === 'person',
      firm: m.user === null,
      at: m.updatedAt,
    }))

  app.get(
    '/api/agents',
    async (): Promise<AgentView[]> => [
      chief(),
      ...world.agents.list().map((a) => ({
        id: a.id,
        name: a.name,
        title: a.title,
        description: a.description,
        model: running(a.id),
        chief: false,
        from: fromView(world, a),
      })),
    ],
  )

  app.get('/api/models', async () => ({
    models: config.models().agents,
    canChange: user.role === 'owner',
  }))

  app.post('/api/agents/:id/model', async (req) => {
    if (user.role !== 'owner') throw new Refused('Only the owner can do that.')
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { model } = z.object({ model: z.string() }).parse(req.body)
    known(id)
    modelOf(model)
    if (id === CHIEF) world.agents.setChiefModel(model)
    else world.agents.change(id, { model })
    world.line({
      ...person(),
      kind: 'agent_changed',
      words: `Changed the model ${id === CHIEF ? CHIEF_CARD.name : world.agents.get(id)?.name} runs on.`,
      data: { changed: id, model },
    })
    engine.useModel(id, model)
    live()
    return { model }
  })

  // the person opened the agent's chat: what failed before no longer marks it in the list
  app.post('/api/agents/:id/seen', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    known(id)
    chatOpened(world, user.id, id)
    live()
    return { ok: true }
  })

  // the Module builder New module opens; none once the person deleted it
  app.get('/api/agents/builder', async () => ({ id: builderId(world) }))

  app.get('/api/agents/:id', async (req): Promise<AgentDetail> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    known(id)
    if (id === CHIEF)
      return {
        ...chief(),
        instructions: '',
        skills: [],
        files: [],
        memories: memoriesOf(id),
        tasks: tasksOf(id),
        routines: automationsOf(id),
        wokenBy: wokenBy(id),
        sites: sitesOf(id),
        earlier: null,
      }
    const a = world.agents.get(id)
    if (!a) throw new Refused('That agent is not there.', 'gone')
    const dir = world.agents.dirOf(id)
    const filesDir = join(dir, 'files')
    return {
      id,
      name: a.name,
      title: a.title,
      description: a.description,
      model: running(a.id),
      chief: false,
      from: fromView(world, a),
      instructions: instructionsOf(world, id),
      skills: skillsOf(dir),
      files: existsSync(filesDir) ? readdirSync(filesDir) : [],
      memories: memoriesOf(id),
      tasks: tasksOf(id),
      routines: automationsOf(id),
      wokenBy: wokenBy(id),
      sites: sitesOf(id),
      earlier: firmInstructions(world, id),
    }
  })

  // A kit agent's earlier instructions, kept beside its kit's, removed on the person's word.
  app.post('/api/agents/:id/earlier/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    await dropFirmInstructions(world, id, person())
    live()
    return { ok: true }
  })

  // A person's own edit of an agent's instructions is a proposal to the Chief of staff, never
  // written as typed: it fits it in with its own tool, or asks with a card where it conflicts. The
  // person's words alone are their message; the Chief of staff also reads what it is for
  // (config/proposing.md). Alpha's own agents change only with Alpha (G1), so theirs are refused
  // here, before anything is sent; a kit agent's stay its kit's, and what the person changed
  // becomes that agent's own How to work (config/proposing-kit.md; rules build step 4, call 6).
  app.post('/api/agents/:id/propose', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { instructions } = z
      .object({ instructions: z.string().trim().min(1).max(20_000) })
      .parse(req.body)
    const a = world.agents.get(id)
    if (!a) throw new Refused('That agent is not there.', 'gone')
    const from = fromOf(world, a)
    if (from.kind !== 'kit') refuseShipped(world, a, 'instructions')
    const was = instructionsOf(world, id)
    const read =
      from.kind === 'kit'
        ? config.proposingKit({
            name: a.name,
            kit: from.name ?? from.label,
            was,
            proposed: instructions,
          })
        : config.proposing({ name: a.name, was, proposed: instructions })
    return { turn: engine.say(user, instructions, null, CHIEF, [], read) }
  })

  // A site taken off an agent's list: a link it writes to that site asks again.
  app.post('/api/agents/:id/sites/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { host } = z.object({ host: z.string().min(1) }).parse(req.body)
    known(id)
    removeHost(placeOf(id), host)
    world.line({
      actor: { kind: 'person', id: user.id },
      kind: 'shaped',
      words: `${placeOf(id).name} may no longer open ${host} without asking.`,
      data: { agent: id, host },
      user: user.id,
    })
    live()
    return { ok: true }
  })

  // A memory a person writes is theirs: the agent reads it and cannot change it.
  app.post('/api/agents/:id/memories', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    known(id)
    const b = z
      .object({
        text: z.string().trim().min(1),
        essential: z.boolean().default(false),
        firm: z.boolean().default(false),
      })
      .parse(req.body)
    const m = world.memories.save({
      agent: id,
      user: b.firm ? null : user.id,
      text: b.text,
      essential: b.essential,
      origin: 'person',
      saidBy: user.id,
      turn: null,
    })
    live()
    return { id: m.id }
  })

  app.post('/api/memories/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const b = z
      .object({ text: z.string().trim().min(1).optional(), essential: z.boolean().optional() })
      .parse(req.body)
    world.memories.edit(id, {
      ...(b.text !== undefined ? { text: b.text } : {}),
      ...(b.essential !== undefined ? { essential: b.essential } : {}),
    })
    live()
    return { ok: true }
  })

  app.post('/api/memories/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.memories.forget(id, 'person')
    live()
    return { ok: true }
  })
  // Undo of that delete, from the notice at the window's foot
  app.post('/api/memories/:id/back', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    world.memories.back(id)
    live()
    return { ok: true }
  })

  app.post('/api/agents/:id/undo', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { commit, path } = z.object({ commit: z.string(), path: z.string() }).parse(req.body)
    const words = await undoAgentChange(world, id, commit, path, person())
    live()
    return { words }
  })

  app.post('/api/agents/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    removeAgent(world, id, person())
    engine.closeAgent(id)
    live()
    return { ok: true }
  })
}
