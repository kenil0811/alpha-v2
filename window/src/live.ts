// What is streaming, by turn, kept outside React's tree: a word arriving re-draws only its own turn,
// never the whole window.
import type { LiveEvent } from '@alpha/core/api'
import { useSyncExternalStore } from 'react'

type Event = Extract<LiveEvent, { type: 'live' }>
export type LiveParts = Event['parts']
export interface LiveTurn {
  text: string
  doing: string | null
  parts: LiveParts
}

let turns: Record<string, LiveTurn> = {}
const watchers = new Set<() => void>()
const tell = () => {
  for (const w of watchers) w()
}

export function applyLive(e: Event): void {
  turns = { ...turns, [e.turn]: { text: e.text, doing: e.doing, parts: e.parts } }
  tell()
}

export function clearLive(): void {
  turns = {}
  tell()
}

const watch = (w: () => void) => {
  watchers.add(w)
  return () => {
    watchers.delete(w)
  }
}

export const useLiveTurn = (turn: string | null): LiveTurn | undefined =>
  useSyncExternalStore(watch, () => (turn ? turns[turn] : undefined))

// Files made from a conversation (Export): each making's moves, counted, so its line under the reply
// asks the core again as it reads and turns into the file; the world changing counts for all of
// them, so a line that missed a move while the core was away catches up.
let made: Record<string, number> = {}
let moved = 0

export function madeMoved(id: string | null): void {
  if (id) made = { ...made, [id]: (made[id] ?? 0) + 1 }
  else moved++
  tell()
}

// its own moves, and the world's while it is made (0 once it is not)
export const useMadeMoves = (id: string, making: boolean): string =>
  useSyncExternalStore(watch, () => `${made[id] ?? 0}:${making ? moved : 0}`)
