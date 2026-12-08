// What a desk is given and says (split from desk.ts for its wall), and the fingerprint a kept
// session is resumed by.
import { createHash } from 'node:crypto'
import type { ConnectorService } from '../connectors/service.ts'
import type { AgentAsk } from '../world/agents/asks.ts'
import type { User } from '../world/world.ts'
import type { QueryFn } from './claudecode.ts'
import type { Provider } from './provider.ts'
import type { ModelRoute } from './route.ts'
import type { AgentBus } from './tools/common.ts'
import { type Hands, TOOL_NAMES } from './tools/index.ts'

export type { QueryFn } from './claudecode.ts'

// A turn as it happens, in order: what the model wrote and the steps between.
export type TurnPart = { kind: 'text'; text: string } | { kind: 'step'; words: string }

export type DeskEvent =
  | { type: 'lines' }
  | { type: 'read' } // a read under way counted something: What Alpha read's line, fetched again
  | { type: 'live'; turn: string; text: string; doing: string | null; parts: TurnPart[] }
  | { type: 'busy'; turn: string }
  | { type: 'idle'; outcome?: 'ok' | 'stopped' | 'failed' }
  | { type: 'made'; id: string } // a file made from a conversation moved on: its line fetched again

export interface DeskOptions {
  // the model behind the desk, or how to pick it when a session opens (the route can change);
  // Claude Code when not given
  provider?: Provider | (() => Provider)
  // every provider the person can choose, by route, for Settings › Models
  providers?: { route: 'subscription' | 'key'; title: string; provider: Provider }[]
  query?: QueryFn // a scripted session for the Claude Code provider (tests)
  emit?: (e: DeskEvent) => void
  granted?: string[] // folders the person granted, read-only
  connectors?: ConnectorService
  hands?: Hands
  route?: ModelRoute // how this install reaches Claude: the person's subscription or a key
  agent?: string // whose desk this is; the Chief of staff's when none
  lane?: string // a task's own thread with that agent
  bus?: AgentBus & {
    settled(user: User, ask: AgentAsk, spent: number | null): void
    interim(user: User, ask: AgentAsk, words: string): void
  }
  // blocks plugins add to the start of a conversation; none when there are none
  starts?: () => string[]
  // Alpha's words alone (measured: six journeys, three runs each way; alone passed 17 of
  // 18 to appended's 18, 8% faster and 9% fewer input tokens, and one prompt serves both routes),
  // or appended to the route's own prompt: `pnpm journey <name> --appended` measures one against
  // the other.
  prompt?: 'appended' | 'alone'
}

export interface Turn {
  turn: string
  text: string // what is sent to the session
  said: { message: number; user: string } | null
  message: string | null // the person's own words, when the turn is on their message
  from?: { id: string; name: string } | null // the module they asked from
  ask?: string | null // the teammate's ask this turn answers
  root?: string | null // the person's request a chain of asks serves
  low?: boolean // a teammate's; a person's own message goes ahead of it
  named?: string[] // the teammates the person picked with @
  answered?: { card: string; words: string } | null // their answer on a card of this conversation
}

// A kept session is resumed only with the same tools (v1 crashed resuming one made on others),
// saying the same of themselves: a session that learned what a tool cannot do keeps believing it
// after an update that lets it, so it starts again, handed what was said so far. So does one that
// was told the person's sites, once they change: it would believe it cannot reach a site.
export function fingerprint(connectorTools: string[], agent = '', say = '', sites = ''): string {
  return createHash('sha256')
    .update(
      [
        ...TOOL_NAMES,
        ...connectorTools,
        ...(agent ? [agent] : []),
        say,
        ...(sites ? [sites] : []),
      ].join(','),
    )
    .digest('hex')
    .slice(0, 16)
}

// What Alpha's own tools say of themselves in this build, for the fingerprint.
export const saidBy = (tools: { name: string; description: string }[]): string =>
  tools.map((t) => `${t.name}:${t.description}`).join('\n')
