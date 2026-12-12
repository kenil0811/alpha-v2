// A boundary as the window reads it, the same wherever it shows: Settings › Boundaries, a module's
// Setup, an agent's page and the panel of something connected. And which of them are about
// something connected, so its panel says what truly asks first there and what does not.
import { type Connector, siteOf } from '@alpha/connector-sdk'
import { agentName, automations } from '../modules/automations.ts'
import { kitOf, managedBy } from '../world/kit-lines.ts'
import type { Rule, RuleSpec } from '../world/rules.ts'
import { appName } from '../world/wording.ts'
import type { Ctx } from './ctx.ts'
import type { RuleView } from './types.ts'

// Whose an Always for acting on a site is: it lets an agent act as that one person.
const personOf = (r: Rule): string | null => r.user ?? r.covers.always?.place.user ?? null

// An Always in the words it was given in, as code wrote them then: it covers one thing (an agent on a
// site, a module's reminders), which what a boundary does has no words for. Its names are bold.
function alwaysParts(r: Rule, agent: (id: string) => string): RuleView['parts'] {
  const { place = {}, automation } = r.covers.always ?? {}
  const names = [place.site, place.from, automation, place.agent && agent(place.agent)]
    .filter((x): x is string => !!x && r.words.includes(x))
    .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!names.length) return [{ text: r.words, bold: false }]
  return r.words
    .split(new RegExp(`(${names.join('|')})`))
    .map((text, i) => ({ text, bold: i % 2 === 1 }))
    .filter((p) => p.text)
}

// The same as a list says it under its heading, which has said already that it goes without asking:
// what it lets go, alone.
function alwaysAct(r: Rule): RuleView['parts'] {
  const { action = '', place = {} } = r.covers.always ?? {}
  const say = (text: string, name: string) => [
    { text, bold: false },
    { text: name, bold: true },
  ]
  if (action === 'act_on_site' && place.site)
    return say('Type and post on ', place.site.replace(/^www\./, ''))
  if (action === 'send_email' && place.kind)
    return say('Send ', /s$/i.test(place.kind) ? place.kind : `${place.kind}s`)
  if (action.startsWith('act:')) {
    const [app = '', tool = ''] = action.slice(4).split('.')
    if (tool === 'send') return say('Send email with ', appName(app))
    if (tool === 'draft') return say('Write drafts in ', appName(app))
    return say('Use ', `${appName(app)}’s ${tool}`)
  }
  const bare = r.words.replace(/^Always /, '').replace(/,? without asking\.?$/, '')
  return [{ text: bare.charAt(0).toUpperCase() + bare.slice(1), bold: false }]
}

export function ruleViews(ctx: Pick<Ctx, 'world' | 'views' | 'user'>) {
  const { world, user } = ctx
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

  // the places it names, each by its name, for a list to say in light words all but the one it is
  // on; whose it is only where Alpha has more than one person
  const onOf = (r: Rule): RuleView['on'] => {
    const automation = r.covers.always?.automation
    const who = r.agent ?? r.covers.always?.place.agent
    const person = world.users().length > 1 ? personOf(r) : null
    return {
      agent: who ? agentName(world, who) : null,
      automation: r.automation
        ? (automations(world).find((x) => x.id === r.automation)?.name ??
          'An automation removed since')
        : (automation ?? null),
      module: r.module ? (world.shape.module(r.module)?.name ?? 'A module removed since') : null,
      person: !person ? null : person === user.id ? 'you' : (world.user(person)?.name ?? 'someone'),
      onItsOwn: !!r.covers.onItsOwn,
    }
  }

  const ruleOut = (r: Rule): RuleView => ({
    id: r.id,
    // with today's names: a renamed table says its new name
    words: r.covers.always ? r.words : world.rules.describe(r),
    parts: r.covers.always ? alwaysParts(r, (id) => agentName(world, id)) : world.rules.parts(r),
    act: r.covers.always ? alwaysAct(r) : world.rules.act(r),
    on: onOf(r),
    said: r.said,
    side: r.side,
    kind: r.kind,
    where: whereOf({ ...r, user: personOf(r) }),
    module: r.module,
    agent: r.agent,
    user: personOf(r),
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
  return { whereOf, ruleOut }
}

// What a boundary must be about to be said on a panel: its connectors, its site, and whose it is.
export interface About {
  connectors: Connector[]
  site: string | null
  user: string
}

const within = (host: string, site: string) => siteOf(host) === site

// Whether it lets something go there that would ask: a send, or an agent's own acts on the site.
export function letsGo(r: Rule, a: About): boolean {
  if (r.side !== 'may' || r.offAt) return false
  const always = r.covers.always
  if (!always) return r.covers.does.includes('send')
  if (!always.action.startsWith('act:')) return true
  const [name = '', tool = ''] = always.action.slice(4).split('.')
  return a.connectors.some((c) => c.manifest.name === name && c.tools[tool]?.effect === 'outward')
}

// Whether a boundary or an Always is about something connected: one that names it, or one on all
// sending (or opening) where this is something that sends (or a site). Another person's own is not.
export function concerns(r: Rule, a: About): boolean {
  if (r.kind !== 'approved') return false
  const person = personOf(r)
  if (person && person !== a.user) return false
  const names = a.connectors.map((c) => c.manifest.name)
  const sends = a.connectors.some((c) => Object.values(c.tools).some((t) => t.effect === 'outward'))
  const always = r.covers.always
  if (always) {
    if (always.action === 'act_on_site') return !!a.site && within(always.place.site ?? '', a.site)
    if (always.action === 'send_email') return sends
    return names.some((n) => always.action.startsWith(`act:${n}.`))
  }
  const { through, sites, does } = r.covers
  if (sites?.length) return !!a.site && sites.some((s) => within(s, a.site as string))
  if (through?.length)
    return through.some(
      (t) => (t === 'browse' && !!a.site) || names.some((n) => t === n || t.startsWith(`${n}.`)),
    )
  return (sends && does.includes('send')) || (!!a.site && does.includes('reach'))
}
