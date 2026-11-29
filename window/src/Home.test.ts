import type { AgentView, CardView } from '@alpha/core/api'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { nearestWidth } from './CardGrid.tsx'
import { fromWhom } from './NeedsYou.tsx'
import { Question } from './ui/question.tsx'

it('snaps a dragged share of the row to the nearest width, a quarter at the least', () => {
  expect(nearestWidth(0.05)).toBe('1/4')
  expect(nearestWidth(0.13)).toBe('1/4')
  expect(nearestWidth(0.2)).toBe('1/4')
  expect(nearestWidth(0.31)).toBe('1/3')
  expect(nearestWidth(0.55)).toBe('1/2')
  expect(nearestWidth(0.8)).toBe('1')
  expect(nearestWidth(1.4)).toBe('1')
})

it("puts each waiting card under its agent in the team's order, an automation's under Automations, sign-ins last", () => {
  const card = (id: string, agent: string, automation = false) =>
    ({ id, agent, automation: automation ? { id: 's', name: 'Morning' } : null }) as CardView
  const agents = [
    { id: 'chief', name: 'Chief of staff', chief: true },
    { id: 'a', name: 'Sales' },
    { id: 'b', name: 'Books' },
  ] as AgentView[]
  const sign = { connection: 'g' } as Parameters<typeof fromWhom>[1][number]
  const f = fromWhom(
    [card('4', 'chief', true), card('1', 'a'), card('2', 'chief'), card('3', 'a', true)],
    [sign],
    agents,
  )
  expect(f.map((x) => [x.key, x.name, x.cards.map((c) => c.id), x.signIns.length])).toEqual([
    ['chief', 'Chief of staff', ['2'], 0],
    ['a', 'Sales', ['1', '3'], 0],
    ['automations', 'Automations', ['4'], 0],
    ['sign-ins', 'Sign-ins', [], 1],
  ])
  expect(fromWhom([], [], agents)).toEqual([])
})

it('shows a question with any two answers in their words, keeping the tick and cross for Yes and No', () => {
  const ask = (options: string[]) =>
    renderToString(
      createElement(Question, {
        words: 'Which deal first?',
        options,
        busy: false,
        onAnswer: () => {},
      }),
    )
  const two = ask(['Harbor', 'Lakeside'])
  expect(two).toContain('>Harbor<')
  expect(two).toContain('>Lakeside<')
  expect(two).not.toContain('aria-label="Decline"')
  // the person's own words always do
  expect(two).toContain('placeholder="Or answer in your own words"')
  expect(ask(['Yes', 'No'])).toContain('aria-label="Decline"')
})
