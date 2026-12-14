// Needs you: everything that waits on the person, as a list sized to its rows (U43, as the
// proposal draws it). Each row is a card or a sign-in: what it says, its kind as a tag, and its
// answer at the row's end: the tick and the cross for yes or no to one thing (L20), the word for an
// act that leaves the firm (L51) or one with choices of its own (Open, the card itself under its
// row), and the chat icon last. What it says opens the card whole, beside (R9). Past three rows,
// the rest open inside it (G1).
import type { AgentView, CardView, Stream } from '@alpha/core/api'
import { Clock, KeyRound } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { api } from './api.ts'
import { CardBox, GATE } from './CardBox.tsx'
import { useCardChat } from './CardChat.tsx'
import { openLink } from './opened.ts'
import { signInWith } from './SignInApps.tsx'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Fold } from './ui/fold.tsx'
import { Group } from './ui/groups.tsx'
import { useLeaving } from './ui/motion.ts'
import { notify } from './ui/notice.tsx'
import { Pill, type Tone } from './ui/pill.tsx'
import { isYesNo, YesNo } from './ui/yes-no.tsx'

type SignIn = Stream['attention'][number]

// Who waiting things are from: an agent, Automations (what an automation's run raised and no agent did),
// or Sign-ins (a connection's).
export interface From {
  key: string
  name: string
  icon?: ReactNode // in place of the initials
  cards: CardView[]
  signIns: SignIn[]
}

const AUTOMATIONS = { name: 'Automations', icon: <Clock className="size-4" /> }

// The ones with something waiting: the agents in the team's order, then Automations, Sign-ins last.
export function fromWhom(cards: CardView[], signIns: SignIn[], agents: AgentView[]): From[] {
  const chief = agents.find((a) => a.chief)?.id
  const whose = (c: CardView) => (c.automation && c.agent === chief ? 'automations' : c.agent)
  const place = (key: string) => {
    const i = agents.findIndex((a) => a.id === key)
    return i < 0 ? agents.length : i
  }
  const out = [...new Set(cards.map(whose))]
    .sort((x, y) => place(x) - place(y))
    .map(
      (key): From => ({
        key,
        ...(key === 'automations'
          ? AUTOMATIONS
          : { name: agents.find((a) => a.id === key)?.name ?? 'An agent' }),
        cards: cards.filter((c) => whose(c) === key),
        signIns: [],
      }),
    )
  if (signIns.length)
    out.push({
      key: 'sign-ins',
      name: 'Sign-ins',
      icon: <KeyRound className="size-4" />,
      cards: [],
      signIns,
    })
  return out
}

// the rows shown before the rest open inside the card (Kenil's call 3, 30 Nov)
const FIRST = 3

// What kind of card it is, as its tag says.
export function kindOf(c: CardView): string {
  if (c.decision) return 'A decision'
  if (c.draft) return 'Goes outside Alpha'
  if (c.filing) return GATE.filing ?? 'A file from your mail'
  if (c.match) return GATE.match ?? 'Maybe the same'
  if (c.review) return GATE.rows ?? 'For you to decide'
  if (c.gate) return GATE[c.gate] ?? 'Needs you'
  return 'A question'
}
const kindTone = (c: CardView): Tone =>
  c.draft || c.gate === 'leaves_world' ? 'warn' : c.decision ? 'accent' : 'neutral'

// How a row answers its card: yes or no to one thing, a send, or the card itself opened under it.
export function howAnswered(c: CardView): 'yes-no' | 'send' | 'draft' | 'open' {
  if (c.draft) return 'draft'
  if (c.filing || c.match || c.review || c.acting || c.site || c.connects != null) return 'open'
  if (c.gate === 'sign_in' || !c.options.length) return 'open'
  if (c.gate === 'leaves_world') return 'send'
  return c.decision || isYesNo(c.options) ? 'yes-no' : 'open'
}

export function NeedsYou({ from }: { from: From[] }) {
  const cards = useLeaving(
    from.flatMap((f) => f.cards),
    (c) => c.id,
  )
  const signIns = from.flatMap((f) => f.signIns)
  const { lone, steps } = bySteps(cards)
  const rows: ReactNode[] = [
    ...lone.map((c) => <CardRow key={c.id} card={c} />),
    ...steps.map((cs) => <StepRow key={cs[0]?.home?.key} cards={cs} />),
    ...signIns.map((a) => <SignInRow key={a.connection} a={a} />),
  ]
  if (!rows.length) return null
  return (
    <Group flush title="Needs you" count={rows.length}>
      {rows.slice(0, FIRST)}
      {rows.length > FIRST && (
        <Fold className="border-hair border-t px-4 py-2 text-sm" summary={`All ${rows.length}`}>
          <div className="-mx-4 mt-2">{rows.slice(FIRST)}</div>
        </Fold>
      )}
    </Group>
  )
}

// One row's frame: what it says, its tag, its answers; what opens under it after.
const ROW = 'flex items-center gap-2.5 px-4 py-2'
const LINE = 'border-hair border-t first:border-t-0'

// The cards of a module's step that asks (a row ready to check, a question of its form) go together,
// one line for all that wait for the same thing; those they cleared are not among them.
export function bySteps(cards: CardView[]): { lone: CardView[]; steps: CardView[][] } {
  const steps = new Map<string, CardView[]>()
  for (const c of cards)
    if (c.home && !c.cleared) steps.set(c.home.key, [...(steps.get(c.home.key) ?? []), c])
  return { lone: cards.filter((c) => !c.home), steps: [...steps.values()] }
}

// How many things wait on Home: a kind of wait once, however many rows wait for it.
export const waitingOnHome = (cards: CardView[]): number => {
  const { lone, steps } = bySteps(cards)
  return lone.length + steps.length
}

// What waits at one step: what it is and needs, the module it is from, the way there, and Clear, which
// takes it off Home while it waits on where it is answered.
function StepRow({ cards }: { cards: CardView[] }) {
  const { busy, problem, act } = useAct()
  const home = cards[0]?.home
  if (!home) return null
  const one = cards.length === 1
  const words = one ? home.one : home.many.replaceAll('{n}', String(cards.length))
  const href = one ? home.href : home.all
  const ids = cards.map((c) => c.id)
  const clear = (on: boolean) => api.post('/api/cards/clear', { ids, on })
  return (
    <div className={LINE}>
      <div className={ROW}>
        <a
          href={href}
          data-tip={one ? undefined : cards.map((c) => c.words).join('\n')}
          className="min-w-0 flex-1 truncate text-ink text-md hover:underline"
        >
          {words}
        </a>
        <Pill>{home.module}</Pill>
        <span className="flex shrink-0 items-center gap-1">
          <Button size="sm" onClick={() => openLink(href)}>
            Open
          </Button>
          <Button
            size="sm"
            variant="ghost"
            busy={busy}
            data-tip={`Off Home for now. It waits in ${home.module}`}
            onClick={() =>
              void act(() => clear(true)).then(
                (ok) =>
                  ok &&
                  notify({
                    words: `Cleared. ${one ? 'It waits' : 'They wait'} in ${home.module}.`,
                    undo: () => void clear(false),
                  }),
              )
            }
          >
            Clear
          </Button>
        </span>
      </div>
      {problem && (
        <div className="px-4 pb-2">
          <Refusal words={problem} />
        </div>
      )}
    </div>
  )
}

function CardRow({ card }: { card: CardView }) {
  const [open, setOpen] = useState(false)
  const { busy, problem, act } = useAct()
  const answer = (a: string) => act(() => api.post(`/api/cards/${card.id}`, { answer: a }))
  const question = card.kind === 'question' && !card.gate
  const chat = useCardChat(card, question ? (w) => void answer(w) : null, busy)
  const how = howAnswered(card)
  return (
    <div className={LINE}>
      <div className={ROW}>
        <a
          href={`#/card/${card.id}`}
          // what would go, at a glance; the card whole is a click away
          data-tip={card.detail ? card.detail.split('\n').slice(0, 2).join('\n') : undefined}
          className="min-w-0 flex-1 truncate text-ink text-md hover:underline"
        >
          {card.words}
        </a>
        <Pill tone={kindTone(card)}>{kindOf(card)}</Pill>
        <span className="flex shrink-0 items-center gap-1">
          {how === 'yes-no' && (
            <YesNo
              value={null}
              disabled={busy}
              onChange={(a) =>
                void answer(a === 'yes' ? (card.options[0] ?? 'Yes') : (card.options[1] ?? 'No'))
              }
            />
          )}
          {how === 'send' && (
            <Button size="sm" busy={busy} onClick={() => void answer(card.options[0] ?? 'Yes')}>
              Send
            </Button>
          )}
          {how === 'draft' && (
            <Button
              size="sm"
              busy={busy}
              onClick={() =>
                void act(() => api.post(`/api/cards/${card.id}/send`, { message: null }))
              }
            >
              Send
            </Button>
          )}
          {how === 'open' && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              Open
            </Button>
          )}
          {chat.icon}
        </span>
      </div>
      {(problem || chat.box) && (
        <div className="flex flex-col gap-1 px-4 pb-2">
          <Refusal words={problem} />
          {chat.box}
        </div>
      )}
      {open && (
        <div className="px-4 pb-3">
          <CardBox id={card.id} card={card} bare />
        </div>
      )}
    </div>
  )
}

function SignInRow({ a }: { a: SignIn }) {
  const { busy, problem, act } = useAct()
  // a press that asks the core shows it is working and goes once (L43)
  const go = a.waiting
    ? { href: '#/settings/connections' }
    : a.inBrowser
      ? { press: () => act(() => api.post(`/api/connections/${a.connection}/sign-in`)) }
      : a.signsInWith
        ? { press: () => act(() => signInWith(a.connection)) }
        : { href: `#/settings/connections?connect=${a.connector}` }
  const words = a.waiting
    ? `${a.title}: ${a.waiting}`
    : a.inBrowser
      ? `${a.title} needs you to sign in: it opens in Chrome`
      : a.signsInWith
        ? `${a.title} needs you to sign in with ${a.signsInWith}: it opens in your browser`
        : `${a.title} needs you to sign in again`
  return (
    <div className={LINE}>
      <div className={ROW}>
        <span className="min-w-0 flex-1 truncate text-ink text-md">{words}</span>
        <Pill>{a.waiting ? 'Waiting on your side' : 'Sign-in'}</Pill>
        {go.href ? (
          <Button size="sm" onClick={() => go.href && openLink(go.href)}>
            Open
          </Button>
        ) : (
          <Button size="sm" busy={busy} onClick={() => void go.press?.()}>
            <KeyRound className="size-3.5" />
            Sign in
          </Button>
        )}
      </div>
      {problem && (
        <div className="px-4 pb-2">
          <Refusal words={problem} />
        </div>
      )}
    </div>
  )
}
