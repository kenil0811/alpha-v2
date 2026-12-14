import type { CardView } from '@alpha/core/api'
import { describe, expect, it } from 'vitest'
import { bySteps, waitingOnHome } from './NeedsYou.tsx'

const home = (key: string) => ({
  key,
  module: 'Applications',
  one: '',
  many: '',
  href: '',
  all: '',
})
const card = (id: string, more: Partial<CardView> = {}) => ({ id, words: id, ...more }) as CardView

describe('what waits on Home (O7)', () => {
  it('is one line for the rows that wait for the same thing, and a line each for the rest', () => {
    const cards = [
      card('a', { home: home('review') }),
      card('b'),
      card('c', { home: home('review') }),
      card('d', { home: home('question') }),
    ]
    const { lone, steps } = bySteps(cards)
    expect(lone.map((c) => c.id)).toEqual(['b'])
    expect(steps.map((s) => s.map((c) => c.id).join())).toEqual(['a,c', 'd'])
    expect(waitingOnHome(cards)).toBe(3)
  })

  it('leaves out what they cleared, and shows one that came since', () => {
    const cleared = card('a', { home: home('review'), cleared: true })
    expect(waitingOnHome([cleared])).toBe(0)
    expect(bySteps([cleared, card('b', { home: home('review') })]).steps).toHaveLength(1)
  })
})
