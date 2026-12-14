// Cards: every question, permission and review as a durable row with one state.
// A permission card holds the exact call it is for; a yes lets that call through once.
import { createHash } from 'node:crypto'
import { all, type Db, json, newId, now, one, parse, run, tx } from './db.ts'
import { type Actor, append } from './journal.ts'
import { Refused } from './kinds.ts'

export type CardKind = 'permission' | 'question' | 'review' | 'match' | 'suggestion'
export type CardState = 'waiting' | 'yes' | 'no' | 'answered' | 'withdrawn' | 'allowed'

export interface Call {
  tool: string
  input: unknown
}

// A question an agent put with its ask tool, and how it is answered (Kenil, 2 Dec: "allow multi
// select/diff formats of answering"): one of its options, several of them, a number, a date or a
// few words; every one may be answered Not sure, you decide, and the agent then chooses.
export const ASKED = 'asked'
export const ANSWER_AS = ['one', 'several', 'number', 'date', 'text'] as const
export type AnswerAs = (typeof ANSWER_AS)[number]
export const UNSURE = 'Not sure, you decide'
export const answerAsOf = (c: Pick<Card, 'call'>): AnswerAs | null =>
  c.call?.tool === ASKED ? ((c.call.input as { as?: AnswerAs }).as ?? 'one') : null

// A decision put to the person (rules C2): what, its amount when it has one, who owns it (a
// person's id) and by when (YYYY-MM-DD). Its yes writes that person's task, due that day.
export interface Decision {
  what: string
  amount: string | null
  owner: string
  by: string
}

export interface CardInput {
  kind: CardKind
  words: string
  detail?: string | null // what the card shows in full: the message to be sent
  help?: string | null // what its ⓘ says (ui-rules R10): what answering it does
  restsOn?: string[]
  cannotUndo?: string | null
  options?: string[]
  gate?: string | null
  call?: Call | null
  user?: string | null
  turn?: string | null
  module?: string | null
  run?: string | null
  agent?: string | null // the conversation it waits in; Alpha's own take it from the actor
  recommends?: string | null // one of its own answers, which the asker recommends (rules C1)
  why?: string | null // why, in a line
  decision?: Decision | null
  actor: Actor
}

export interface Card {
  id: string
  kind: CardKind
  state: CardState
  user: string | null
  words: string
  detail: string | null
  help: string | null
  restsOn: string[]
  cannotUndo: string | null
  options: string[]
  gate: string | null
  call: Call | null
  answer: string | null
  decidedBy: string | null
  decidedAt: string | null
  usedAt: string | null
  lapsedAt: string | null // a yes not used within its hours: asked again
  clearedAt?: string | null // off the person's Home, still waiting where it is answered
  module: string | null
  run: string | null // the run that opened it, and through it the task it serves
  turn: string | null
  agent: string | null
  recommends: string | null
  why: string | null
  decision: Decision | null
  createdAt: string
}

interface CardRow {
  id: string
  kind: CardKind
  state: CardState
  user_id: string | null
  words: string
  detail: string | null
  help: string | null
  rests_on: string
  cannot_undo: string | null
  options: string
  gate: string | null
  call: string | null
  answer: string | null
  decided_by: string | null
  decided_at: string | null
  used_at: string | null
  lapsed_at: string | null
  module_id: string | null
  run_id: string | null
  turn_id: string | null
  agent_id: string | null
  recommends: string | null
  why: string | null
  decision: string | null
  cleared_at: string | null
  created_at: string
}

function toCard(r: CardRow): Card {
  return {
    id: r.id,
    kind: r.kind,
    state: r.state,
    user: r.user_id,
    words: r.words,
    detail: r.detail,
    help: r.help ?? null,
    restsOn: parse(r.rests_on, []),
    cannotUndo: r.cannot_undo,
    options: parse(r.options, []),
    gate: r.gate,
    call: parse(r.call, null),
    answer: r.answer,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    usedAt: r.used_at,
    lapsedAt: r.lapsed_at,
    module: r.module_id,
    run: r.run_id,
    turn: r.turn_id,
    agent: r.agent_id,
    recommends: r.recommends ?? null,
    why: r.why ?? null,
    decision: parse(r.decision, null),
    clearedAt: r.cleared_at ?? null,
    createdAt: r.created_at,
  }
}

// The same call, whatever order its input's keys came in.
export function callKey(call: Call): string {
  const sorted = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sorted)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, x]) => [k, sorted(x)]),
          )
        : v
  return createHash('sha256')
    .update(JSON.stringify([call.tool, sorted(call.input)]))
    .digest('hex')
}

export class Cards {
  private db: Db
  // told of every answer, in its transaction: a card whose answer writes a value (a fold's pick)
  onAnswered: ((card: Card, answer: string, by: Actor) => void) | null = null

  constructor(db: Db) {
    this.db = db
  }

  // One waiting card per identical call: a newer twin withdraws the older.
  open(input: CardInput): Card {
    const options = input.options ?? (input.kind === 'permission' ? ['Yes', 'No'] : [])
    // what the asker recommends is one of the card's own answers, with why (rules C1)
    if (input.recommends != null) {
      if (!options.includes(input.recommends))
        throw new Refused(
          `What a card recommends is one of its answers${options.length ? ` (${options.join(', ')})` : ''}.`,
        )
      if (!input.why?.trim()) throw new Refused('Say why, in a line, beside what it recommends.')
    }
    // a decision says what, who owns it and by when, and is answered yes or no (rules C2)
    if (input.decision) {
      const d = input.decision
      if (!d.what.trim() || !d.owner || !/^\d{4}-\d{2}-\d{2}$/.test(d.by))
        throw new Refused('A decision says what, who owns it and by when (a date).')
      if (options.length !== 2) throw new Refused('A decision is answered Yes or No.')
    }
    return tx(this.db, () => {
      const key = input.call ? callKey(input.call) : null
      if (key) {
        for (const twin of all<{ id: string }>(
          this.db,
          "SELECT id FROM cards WHERE call_key = ? AND state = 'waiting'",
          key,
        ))
          this.close(twin.id, 'withdrawn', null, input.actor, 'A newer card asks the same.')
      }
      const id = newId('c')
      run(
        this.db,
        `INSERT INTO cards (id, kind, state, user_id, words, detail, help, rests_on, cannot_undo,
           options, gate, call_key, call, module_id, run_id, turn_id, agent_id, recommends, why,
           decision, created_at)
         VALUES (?, ?, 'waiting', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        input.kind,
        input.user ?? null,
        input.words,
        input.detail ?? null,
        input.help ?? null,
        json(input.restsOn ?? []),
        input.cannotUndo ?? null,
        json(options),
        input.gate ?? null,
        key,
        input.call ? json(input.call) : null,
        input.module ?? null,
        input.run ?? null,
        input.turn ?? null,
        input.agent ?? (input.actor.kind === 'alpha' ? (input.actor.id ?? null) : null),
        input.recommends ?? null,
        input.recommends != null ? (input.why?.trim() ?? null) : null,
        input.decision ? json(input.decision) : null,
        now(),
      )
      append(this.db, {
        actor: input.actor,
        kind: 'card_opened',
        words: input.words,
        data: { card: id, kind: input.kind, gate: input.gate ?? null },
        user: input.user ?? null,
        turn: input.turn ?? null,
        module: input.module ?? null,
        run: input.run ?? null,
        card: id,
      })
      return this.get(id) as Card
    })
  }

  get(id: string): Card | undefined {
    const r = one<CardRow>(this.db, 'SELECT * FROM cards WHERE id = ?', id)
    return r ? toCard(r) : undefined
  }

  // Cleared off the person's Home, or put back: the card waits on where it is answered, and asks nothing
  // of them there. One asked anew is a new card, and shows.
  clear(ids: string[], on: boolean): void {
    for (const id of ids)
      run(this.db, 'UPDATE cards SET cleared_at = ? WHERE id = ?', on ? now() : null, id)
  }

  waiting(user?: string): Card[] {
    return all<CardRow>(
      this.db,
      `SELECT * FROM cards WHERE state = 'waiting' ${user ? 'AND (user_id = ? OR user_id IS NULL)' : ''} ORDER BY created_at`,
      ...(user ? [user] : []),
    ).map(toCard)
  }

  // A person's answer. Only a person answers a card: an automation never can (a wall).
  // `said` keeps the answer in fuller words than its option (Added 1 of 2).
  answer(id: string, answer: string, by: Actor, said?: string): Card {
    if (by.kind !== 'person') throw new Refused('Only the person can answer a card.')
    return tx(this.db, () => {
      const card = this.get(id)
      if (!card) throw new Refused('That card is not there.')
      if (card.state !== 'waiting') throw new Refused('That card has already been answered.')
      const yesNo = card.kind === 'permission' || card.options.length === 2
      // a permission's yes is in its own words (Send it); a plain Yes or No still answers it
      const isYes =
        answer === (card.options[0] ?? 'Yes') || (card.kind === 'permission' && answer === 'Yes')
      const isNo =
        answer === (card.options[1] ?? 'No') || (card.kind === 'permission' && answer === 'No')
      const state: CardState = yesNo ? (isYes ? 'yes' : isNo ? 'no' : 'answered') : 'answered'
      this.close(id, state, said ?? answer, by, null)
      const out = this.get(id) as Card
      this.onAnswered?.(out, answer, by)
      return out
    })
  }

  // Whether anything was ever sent to this address from here: a yes on a card for this tool to
  // it, or an automation's draft the person let go (the journal's own record of every send).
  approvedTo(tool: string, to: string): boolean {
    return (
      !!one(
        this.db,
        `SELECT 1 FROM cards WHERE state IN ('yes', 'allowed') AND json_extract(call, '$.tool') = ?
           AND lower(json_extract(call, '$.input.to')) = lower(?)`,
        tool,
        to.trim(),
      ) ||
      !!one(
        this.db,
        `SELECT 1 FROM journal WHERE kind = 'draft_decided' AND json_extract(data, '$.outcome') = 'sent'
           AND lower(json_extract(data, '$.to')) = lower(?)`,
        to.trim(),
      )
    )
  }

  withdraw(id: string, by: Actor, why: string): void {
    tx(this.db, () => {
      const card = this.get(id)
      if (card?.state === 'waiting') this.close(id, 'withdrawn', null, by, why)
    })
  }

  // The person's answer that lets one row into a table its module adds to only on that word
  // (added_on): a card they answered with it, within its hours, taken once.
  takeAnswer(user: string, word: string, hours: number): Card | undefined {
    return tx(this.db, () => {
      const r = one<CardRow>(
        this.db,
        `SELECT * FROM cards WHERE user_id = ? AND lower(answer) = lower(?) AND state IN ('yes', 'answered')
         AND used_at IS NULL AND decided_at >= ? ORDER BY decided_at DESC LIMIT 1`,
        user,
        word,
        new Date(Date.now() - hours * 3_600_000).toISOString(),
      )
      if (!r) return undefined
      run(this.db, 'UPDATE cards SET used_at = ? WHERE id = ?', now(), r.id)
      append(this.db, {
        actor: { kind: 'system' },
        kind: 'card_used',
        words: `Went ahead: ${r.words}`,
        data: { card: r.id },
        user: r.user_id,
        turn: r.turn_id,
        module: r.module_id,
        card: r.id,
      })
      return toCard({ ...r, used_at: now() })
    })
  }

  // The yes that lets one call through: found by the call itself, used once, and only within
  // its hours (limits.yaml yes_hours): a yes answers the call in front of the person, and the same
  // call hours later is out of that context. An older yes lapses, said in Activity, and the call
  // asks again.
  useYes(call: Call, hours: number): Card | undefined {
    return tx(this.db, () => {
      const edge = Date.now() - hours * 3_600_000
      let r: CardRow | undefined
      for (const c of all<CardRow>(
        this.db,
        "SELECT * FROM cards WHERE call_key = ? AND state = 'yes' AND used_at IS NULL AND lapsed_at IS NULL ORDER BY decided_at DESC",
        callKey(call),
      )) {
        if (c.decided_at && Date.parse(c.decided_at) >= edge) {
          r ??= c
          continue
        }
        run(this.db, 'UPDATE cards SET lapsed_at = ? WHERE id = ?', now(), c.id)
        append(this.db, {
          actor: { kind: 'system' },
          kind: 'card_lapsed',
          words: `Your yes on “${c.words}” lapsed after ${hours} hours; Alpha asks again.`,
          data: { card: c.id },
          user: c.user_id,
          turn: c.turn_id,
          module: c.module_id,
          card: c.id,
        })
      }
      if (!r) return undefined
      run(this.db, 'UPDATE cards SET used_at = ? WHERE id = ?', now(), r.id)
      append(this.db, {
        actor: { kind: 'system' },
        kind: 'card_used',
        words: `Went ahead: ${r.words}`,
        data: { card: r.id },
        user: r.user_id,
        turn: r.turn_id,
        module: r.module_id,
        card: r.id,
      })
      return toCard({ ...r, used_at: now() })
    })
  }

  // A yes used on a call the tool then refused: nothing was done, so the yes stands for the next try.
  keepYes(id: string): void {
    const r = one<CardRow>(this.db, "SELECT * FROM cards WHERE id = ? AND state = 'yes'", id)
    if (!r?.used_at) return
    run(this.db, 'UPDATE cards SET used_at = NULL WHERE id = ?', id)
    append(this.db, {
      actor: { kind: 'system' },
      kind: 'card_kept',
      words: `That step did not work, so your yes on “${r.words}” still stands.`,
      data: { card: r.id },
      user: r.user_id,
      turn: r.turn_id,
      module: r.module_id,
      card: r.id,
    })
  }

  // A card found by parts of its call, not the whole of it: the browser's acting cards are for an
  // agent, a site and a piece of work, whatever the step that first asked.
  private byParts(tool: string, parts: Record<string, string>, where: string): CardRow[] {
    return all<CardRow>(
      this.db,
      `SELECT * FROM cards WHERE json_extract(call, '$.tool') = ? AND ${where} ORDER BY decided_at DESC, created_at DESC`,
      tool,
    ).filter((r) => {
      const input = parse<{ input?: Record<string, unknown> }>(r.call, {}).input ?? {}
      return Object.entries(parts).every(([k, v]) => input[k] === v)
    })
  }

  waitingFor(tool: string, parts: Record<string, string>): Card | undefined {
    const r = this.byParts(tool, parts, "state = 'waiting'")[0]
    return r ? toCard(r) : undefined
  }

  // The yes that holds for what its parts name, within its hours (limits.yaml yes_hours): every
  // call it covers goes while it holds, or with `once` only the first. An older yes lapses, said
  // in Activity, and the next call asks again.
  yesFor(
    tool: string,
    parts: Record<string, string>,
    hours: number,
    once: boolean,
  ): Card | undefined {
    return tx(this.db, () => {
      const edge = Date.now() - hours * 3_600_000
      const live = `state = 'yes' AND lapsed_at IS NULL${once ? ' AND used_at IS NULL' : ''}`
      let r: CardRow | undefined
      for (const c of this.byParts(tool, parts, live)) {
        if (c.decided_at && Date.parse(c.decided_at) >= edge) {
          r ??= c
          continue
        }
        run(this.db, 'UPDATE cards SET lapsed_at = ? WHERE id = ?', now(), c.id)
        append(this.db, {
          actor: { kind: 'system' },
          kind: 'card_lapsed',
          words: `Your yes on “${c.words}” lapsed after ${hours} hours; Alpha asks again.`,
          data: { card: c.id },
          user: c.user_id,
          turn: c.turn_id,
          module: c.module_id,
          card: c.id,
        })
      }
      if (!r) return undefined
      if (r.used_at) return toCard(r)
      run(this.db, 'UPDATE cards SET used_at = ? WHERE id = ?', now(), r.id)
      append(this.db, {
        actor: { kind: 'system' },
        kind: 'card_used',
        words: `Went ahead: ${r.words}`,
        data: { card: r.id },
        user: r.user_id,
        turn: r.turn_id,
        module: r.module_id,
        card: r.id,
      })
      return toCard({ ...r, used_at: now() })
    })
  }

  private close(
    id: string,
    state: CardState,
    answer: string | null,
    by: Actor,
    why: string | null,
  ): void {
    const card = this.get(id) as Card
    run(
      this.db,
      'UPDATE cards SET state = ?, answer = ?, decided_by = ?, decided_at = ? WHERE id = ?',
      state,
      answer,
      by.id ? `${by.kind}:${by.id}` : by.kind,
      now(),
      id,
    )
    const said =
      card.kind === 'question' && answer
        ? `Chose ${answer}`
        : state === 'yes'
          ? 'Yes'
          : state === 'no'
            ? 'No'
            : state === 'withdrawn'
              ? 'Withdrawn'
              : `Answered "${answer}"`
    append(this.db, {
      actor: by,
      kind: 'card_closed',
      words: `${said}: ${card.words}${why ? ` (${why})` : ''}`,
      data: { card: id, state, answer },
      user: card.user,
      turn: card.turn,
      module: card.module,
      card: id,
    })
  }
}
