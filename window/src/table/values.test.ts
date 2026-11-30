// Where a value goes outside Alpha: links and web addresses to the browser, emails and phones.
import type { FieldView } from '@alpha/core/api'
import { describe, expect, it } from 'vitest'
import { hrefOf, readValue, typedMoney } from './values.ts'

const f = (kind: string) => ({ kind }) as FieldView

describe('a value’s address', () => {
  it('opens a link, with or without its https', () => {
    expect(hrefOf(f('link'), 'https://a.com/x')).toBe('https://a.com/x')
    expect(hrefOf(f('link'), 'a.com')).toBe('https://a.com')
  })
  it('opens a web address written in a text field, and nothing else there', () => {
    expect(hrefOf(f('text'), 'http://b.org')).toBe('http://b.org')
    expect(hrefOf(f('text'), 'b.org')).toBeNull()
  })
  it('writes to an email and calls a phone', () => {
    expect(hrefOf(f('email'), 'ann@a.com')).toBe('mailto:ann@a.com')
    expect(hrefOf(f('phone'), '+1 (314) 555-0100')).toBe('tel:+13145550100')
  })
  it('goes nowhere when empty', () => {
    expect(hrefOf(f('link'), '  ')).toBeNull()
    expect(hrefOf(f('link'), null)).toBeNull()
  })
})

describe('money typed back', () => {
  const costs = { name: 'Costs', kind: 'money' } as FieldView
  const was = { amount: 31900, currency: 'USD' }
  it('is written as it is shown, and reads back the same', () => {
    expect(typedMoney(was)).toBe('$31,900')
    expect(readValue(costs, '$31,900', was)).toEqual({ value: was })
    expect(readValue(costs, '32000', was)).toEqual({ value: { amount: 32000, currency: 'USD' } })
    expect(readValue(costs, '€1,250.50', { amount: 1, currency: 'EUR' })).toEqual({
      value: { amount: 1250.5, currency: 'EUR' },
    })
  })
  it('refuses words with no number in them', () => {
    expect(readValue(costs, 'about right', was)).toHaveProperty('problem')
  })
})
