// A question card: the question is one short line, and what it rests on (a preview, the deals a
// source lists) goes in detail, shown under it.

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { answerAsOf } from '../../world/cards.ts'
import type { User } from '../../world/world.ts'
import { World } from '../../world/world.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { deskTools } from './desk.ts'

let home: string
let world: World
let user: User
let ask: ToolEntry

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-ask-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  user = world.owner('Kenil')
  const tooling: Tooling = {
    world,
    here: {
      current: { user, turn: '1', said: null, message: 'add it as a source' },
      fromSubagent: false,
      touched: new Set<string>(),
      afterTurn: [],
    },
    ctx: () => ({ actor: { kind: 'alpha' }, user: user.id, turn: '1', said: null }),
  }
  ask = deskTools(tooling).find((t) => t.name === 'ask') as ToolEntry
})

afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const text = (r: Awaited<ReturnType<ToolEntry['handler']>>) =>
  r.content.map((c) => ('text' in c ? c.text : '')).join('')

it('keeps the question to one line and puts what it rests on in detail', async () => {
  const long = await ask.handler({
    question:
      'Add Accounting Biz Brokers (accountingbizbrokers.com/listings) as a deal source? A test read of its first state page (Arkansas) found 9 listings, e.g. East Central AR CPA Firm (ABB-AR1181): asking $1,320,000, revenue $1,200,000. It would be read every morning at 07:00.',
    options: ['Add', 'Cancel'],
  })
  expect(long.isError).toBe(true)
  expect(text(long)).toMatch(/^The question is too long for a card/)
  expect(world.cards.waiting(user.id)).toEqual([])
  const detail =
    'Its Arkansas page lists 9 firms:\n\n- East Central AR CPA Firm: asking $1,320,000\n- Little Rock CPA Firm: asking $548,000'
  const out = await ask.handler({
    question: 'Add Accounting Biz Brokers as a deal source?',
    detail,
    options: ['Add', 'Cancel'],
  })
  expect(out.isError).toBeFalsy()
  const card = world.cards.waiting(user.id)[0]
  expect(card?.words).toBe('Add Accounting Biz Brokers as a deal source?')
  expect(card?.detail).toBe(detail)
  // every question but a plain yes or no may be answered Not sure, you decide
  expect(card?.options).toEqual(['Add', 'Cancel', 'Not sure, you decide'])
})

it('asks for several, a number or a date, and keeps a plain yes or no plain', async () => {
  const several = await ask.handler({ question: 'Which come by email?', answer_as: 'several' })
  expect(text(several)).toMatch(/options to pick several from/)
  await ask.handler({
    question: 'Which come by email?',
    options: ['Invoices', 'Quotes', 'Receipts'],
    answer_as: 'several',
  })
  await ask.handler({ question: 'About how many a week?', answer_as: 'number' })
  await ask.handler({ question: 'Shall I go on?', options: ['Yes', 'No'] })
  const cards = world.cards.waiting(user.id)
  const by = (w: string) => cards.find((c) => c.words === w)
  expect(answerAsOf(by('Which come by email?') ?? { call: null })).toBe('several')
  expect(by('About how many a week?')?.options).toEqual(['Not sure, you decide'])
  expect(answerAsOf(by('About how many a week?') ?? { call: null })).toBe('number')
  expect(by('Shall I go on?')?.options).toEqual(['Yes', 'No'])
  expect(by('Shall I go on?')?.call).toBeNull()
})
