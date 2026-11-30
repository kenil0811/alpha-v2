import type { AgentView, CardView } from '@alpha/core/api'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { arrange, nearestWidth } from './CardGrid.tsx'
import { fromWhom } from './NeedsYou.tsx'
import { Question } from './ui/question.tsx'

it('snaps a dragged share of the row to the nearest width, a sixth at the least', () => {
  expect(nearestWidth(0.05)).toBe('1/6')
  expect(nearestWidth(0.13)).toBe('1/6')
  expect(nearestWidth(0.22)).toBe('1/4')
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

it('places Home’s cards where the person put them, the rest in the first free place', () => {
  const card = (key: string, w: number, h = 10) => ({ key, w, h })
  // none placed: left to right, then the next row down
  expect(arrange([card('a', 24), card('b', 24), card('c', 12)], {})).toEqual([
    { key: 'a', x: 0, y: 0, w: 24, h: 10 },
    { key: 'b', x: 24, y: 0, w: 24, h: 10 },
    { key: 'c', x: 0, y: 10, w: 12, h: 10 },
  ])
  // placed where put, gaps and all; the rest fill around it
  const placed = arrange([card('a', 12), card('b', 12)], { a: { x: 24, y: 20 } })
  expect(placed).toEqual([
    { key: 'a', x: 24, y: 20, w: 12, h: 10 },
    { key: 'b', x: 0, y: 0, w: 12, h: 10 },
  ])
  // the one being moved lands where dropped; one it lands on goes down out of its way
  const moved = arrange(
    [card('a', 24), card('b', 24)],
    { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } },
    'b',
  )
  expect(moved).toEqual([
    { key: 'b', x: 0, y: 0, w: 24, h: 10 },
    { key: 'a', x: 0, y: 10, w: 24, h: 10 },
  ])
  // never past the row's right edge
  expect(arrange([card('a', 24)], { a: { x: 40, y: 0 } })[0]?.x).toBe(24)
})
