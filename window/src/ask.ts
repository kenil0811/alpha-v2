// The assistant opened on something: the panel opens with its box empty and a tag above it saying
// what the person's message will be about (a row, a card); Alpha reads that behind their words,
// which stay their own (Kenil, 29 Nov: nothing is ever put in the box for them). Kept here until a
// composer takes it, since a folded panel has none yet.
import type { SayAbout } from '@alpha/core/api'
import { api } from './api.ts'

export interface AskedAbout {
  about: SayAbout
  label: string // what the tag says: "About Oat Mill"
}

let waiting: AskedAbout | null = null

export function askAbout(about: SayAbout, label: string) {
  waiting = { about, label }
  showAsk()
}

// Open the assistant's panel, on what was just said to it.
export function showAsk() {
  window.dispatchEvent(new Event('alpha:ask'))
}

// Add new… in a dropdown: the person's words go to Alpha as they typed them, Alpha reading that they
// are a new choice of that field; the assistant shows, where its question or its card follows.
export async function askForNew(field: { table: string; field: string }, words: string) {
  await api.post('/api/say', { words, about: { kind: 'choice', ...field } })
  showAsk()
}

export function takeAsk(): AskedAbout | null {
  const w = waiting
  waiting = null
  return w
}
