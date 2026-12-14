// What whoever runs a hosted Alpha may not do in someone's space (docs/rules.md, A10). Looking changes
// nothing, whatever the window asks. Making changes leaves what is that person's alone: their password,
// their sign-ins and accounts, their computer, their boundaries, and all their data at once. Their
// cards are theirs too (routes/cards.ts), and an agent asked by the visitor reaches nothing outside
// (engine/gate.ts). Held on the route a request reached, so no address writes its way round.
import type { Visit } from '../world/visits.ts'

// a visit's own: to make changes or only look, and to leave
const ITS_OWN = new Set(['/api/visit', '/api/session/out'])

const THEIRS = [
  '/api/accounts',
  '/api/bridge',
  '/api/cards/clear',
  '/api/computers',
  '/api/connect',
  '/api/connections',
  '/api/connectors',
  '/api/data',
  '/api/model',
  '/api/rules',
  '/api/session',
  '/api/setup',
  '/api/sign-in-apps',
  '/api/sites',
  '/api/story',
]
// read now what a connection brings already: how a stale table is put right
const BUT = new Set(['/api/connections/:id/sync'])
// a live page of theirs, where what is typed reaches a site they are signed in to
const LIVE = ['/ws/live', '/ws/watch']

const under = (path: string, of: string) => path === of || path.startsWith(`${of}/`)

export function refusedToVisit(v: Visit, method: string, path: string): string | null {
  const whose = v.owner.name
  if (LIVE.some((p) => under(path, p))) return `That page is for ${whose} alone to see and use.`
  if (method === 'GET' || method === 'HEAD') return null
  if (ITS_OWN.has(path)) return null
  if (!v.fixing)
    return `You are only looking at ${whose}’s space. Press Make changes at the top to change something.`
  if (!BUT.has(path) && THEIRS.some((p) => under(path, p))) return `That is for ${whose} to do.`
  return null
}
