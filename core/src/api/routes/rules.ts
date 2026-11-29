// The firm's lines: boundaries as Settings › Boundaries, a module's Setup and an agent's page list
// them, and How to work lines; and the person's own acts on them (step 2's plan, 28 Nov): Switch
// off and on, the side picked, the words rewritten through the Chief of staff, Delete and Bring
// back, Approve or Dismiss on what Alpha noticed. A boundary is made only on its Save card (cards.ts,
// the engine's answer); everyone signed in may change every line for now (the rules doc, call 14).
import { z } from 'zod'
import { config } from '../../config.ts'
import { agentName, automations } from '../../modules/automations.ts'
import { asksBeforeSites, setAskBeforeSites } from '../../modules/runs/reach.ts'
import { CHIEF } from '../../world/agents/index.ts'
import type { HowLine } from '../../world/how.ts'
import { Refused } from '../../world/kinds.ts'
import { kitOf, managedBy } from '../../world/kit-lines.ts'
import { bringBack, removeLine, setSide } from '../../world/rule-edits.ts'
import { type Rule, type RuleSpec, SAVE_ANSWERS, SAVE_RULE, type Side } from '../../world/rules.ts'
import type { Ctx } from '../ctx.ts'
import { keptField, keptTable } from '../kept.ts'
import type { HowLineView, KeptTable, RowLine, RuleView, WaitingRuleView } from '../types.ts'

export function registerRules(ctx: Ctx): void {
  const { app, world, user, live, asPerson, engine } = ctx
  const { byWords } = ctx.views

  // where a line holds: each place it names, or everyone
  const whereOf = (s: Pick<RuleSpec, 'module' | 'agent' | 'user' | 'automation'>) => {
    const places = [
      ...(s.module ? [world.shape.module(s.module)?.name ?? 'A module removed since'] : []),
      ...(s.agent ? [agentName(world, s.agent)] : []),
      ...(s.automation
        ? [
            automations(world).find((x) => x.id === s.automation)?.name ??
              'An automation removed since',
          ]
        : []),
      ...(s.user ? [`${world.user(s.user)?.name ?? 'Someone'}'s own`] : []),
    ]
    return places.length ? places.join(' · ') : 'Everyone'
  }
  const SIDE: Record<Side, string> = { never: 'Never', ask: 'Ask first', may: 'May' }
  const kindOf = (v: RuleView) => (v.kind === 'inferred' ? 'Noticed' : SIDE[v.side])

  const ruleOut = (r: Rule): RuleView => ({
    id: r.id,
    words: world.rules.describe(r), // with today's names: a renamed table says its new name
    parts: world.rules.parts(r),
    said: r.said,
    side: r.side,
    kind: r.kind,
    where: whereOf(r),
    module: r.module,
    agent: r.agent,
    user: r.user,
    automation: r.automation,
    madeBy: byWords(r.madeBy),
    madeAt: r.madeAt,
    uses: r.uses,
    lastUsedAt: r.lastUsedAt,
    offAt: r.offAt,
    always: !!r.covers.always,
    noticedFrom: (r.source.lines ?? []).flatMap((id) => {
      const l = world.lineById(id)
      return l ? [{ id: l.id, at: l.at, words: l.words }] : []
    }),
    kit: kitOf(world.db, r.kit),
    managed: managedBy(world.db, r.kit),
  })

  // every rule, or a module's and those of all of Alpha
  app.get('/api/rules', async (req): Promise<RuleView[]> => {
    const { module } = z.object({ module: z.string().optional() }).parse(req.query)
    return world.rules.list(module).map(ruleOut)
  })

  // Rules waiting on their Save card: a module's and those of all of Alpha, or
  // every one; each answered through its own card, Approve with its yes and Decline with its no.
  app.get('/api/rules/waiting', async (req): Promise<WaitingRuleView[]> => {
    const { module } = z.object({ module: z.string().optional() }).parse(req.query)
    return world.cards.waiting(user.id).flatMap((c) => {
      if (c.call?.tool !== SAVE_RULE) return []
      const s = c.call.input as RuleSpec
      if (module && s.module && s.module !== module) return []
      return [
        {
          card: c.id,
          words: world.rules.describe(s),
          side: s.side,
          where: whereOf(s),
          module: s.module,
          agent: s.agent,
          user: s.user,
          automation: s.automation,
          replaces: s.replaces ?? null,
          askedAt: c.createdAt,
          ...SAVE_ANSWERS,
        },
      ]
    })
  })

  // The one standing choice at the top of Permissions: whether agents and their scripts ask before
  // opening a site they were not shown and have not listed. Off on a fresh install.
  app.get('/api/rules/ask-before-sites', async () => ({ on: asksBeforeSites(world) }))
  app.post('/api/rules/ask-before-sites', async (req) => {
    if (user.role !== 'owner') throw new Refused('Only the owner can do that.')
    const { on } = z.object({ on: z.boolean() }).parse(req.body)
    setAskBeforeSites(world, on, asPerson)
    live()
    return { on }
  })

  // Approve what Alpha noticed; switch a line off (for what Alpha noticed, Dismiss) or on again
  for (const act of ['approve', 'off', 'on'] as const)
    app.post(`/api/rules/:id/${act}`, async (req): Promise<RuleView> => {
      const { id } = z.object({ id: z.string() }).parse(req.params)
      const r =
        act === 'approve'
          ? world.rules.approve(id, asPerson)
          : world.rules.switch(id, act === 'on', asPerson)
      live()
      return ruleOut(r)
    })

  const line = (id: string) => {
    const r = world.rules.get(id)
    if (!r) throw new Refused('That boundary is not there.')
    return r
  }

  // Its side picked on its line, at once; Undo picks the old one again.
  app.post('/api/rules/:id/side', async (req): Promise<RuleView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { side } = z.object({ side: z.enum(['never', 'ask', 'may']) }).parse(req.body)
    setSide(world.db, line(id), side, (s) => world.rules.describe(s), asPerson)
    live()
    return ruleOut(line(id))
  })

  // Its words rewritten on its line: a proposal to the Chief of staff, which writes the boundary
  // they mean on a Save card for this line (config/rewording.md); Save puts it in the old one's place.
  app.post('/api/rules/:id/words', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { words } = z.object({ words: z.string().trim().min(1).max(2_000) }).parse(req.body)
    const r = line(id)
    const read = config.rewording({ id: r.id, was: world.rules.describe(r), words })
    return { turn: engine.say(user, words, null, CHIEF, [], read) }
  })

  // Deleted from its line, a boundary or a How to work line; Bring back returns it as it was.
  app.post('/api/rules/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    removeLine(world.db, id, asPerson)
    live()
    return { ok: true }
  })
  app.post('/api/rules/:id/back', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    bringBack(world.db, id, asPerson)
    live()
    return { ok: true }
  })

  // How to work: everyone's and this person's, a module's, or an agent's own.
  const howOut = (l: HowLine): HowLineView => ({
    id: l.id,
    words: l.words,
    for: l.agent ? 'agent' : l.module ? 'module' : l.user ? 'me' : 'everyone',
    module: l.module,
    agent: l.agent,
    heading: l.heading,
    madeBy: byWords(l.madeBy),
    madeAt: l.madeAt,
    offAt: l.offAt,
    kit: kitOf(world.db, l.kit),
    managed: managedBy(world.db, l.kit),
  })
  app.get('/api/how', async (req): Promise<HowLineView[]> => {
    const { module, agent } = z
      .object({ module: z.string().optional(), agent: z.string().optional() })
      .parse(req.query)
    const lines = agent
      ? world.how.list({ agent })
      : module
        ? world.how.list({ module })
        : [...world.how.list({ user: null }), ...world.how.list({ user: user.id })]
    // switched-on lines first, then those switched off, greyed
    return [...lines.filter((l) => !l.offAt), ...lines.filter((l) => l.offAt)].map(howOut)
  })
  // A How to work line switched off (kept, not followed) or on again.
  for (const act of ['off', 'on'] as const)
    app.post(`/api/how/:id/${act}`, async (req): Promise<HowLineView> => {
      const { id } = z.object({ id: z.string() }).parse(req.params)
      const l = world.how.switch(id, act === 'on', asPerson)
      live()
      return howOut(l)
    })
  // A How to work line written in place, kept as typed: everyone's, or a module's or an agent's.
  app.post('/api/how', async (req): Promise<HowLineView> => {
    const b = z
      .object({
        words: z.string().trim().min(1).max(2_000),
        module: z.string().optional(),
        agent: z.string().optional(),
      })
      .parse(req.body)
    if (b.module && !world.shape.module(b.module)) throw new Refused('That module is not there.')
    if (b.agent && !world.agents.get(b.agent)) throw new Refused('That agent is not there.')
    const l = world.how.keep(
      b.words,
      b.agent ? { agent: b.agent } : b.module ? { module: b.module } : {},
      asPerson,
    )
    live()
    return howOut(l)
  })
  // A How to work line's words changed in place, as typed.
  app.post('/api/how/:id', async (req): Promise<HowLineView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { words } = z.object({ words: z.string().trim().min(1).max(2_000) }).parse(req.body)
    const l = world.how.change(id, words, asPerson)
    live()
    return howOut(l)
  })
}
