import type { DrawnAnswer } from '@alpha/core/api'
import { describe, expect, it } from 'vitest'
import { lines } from './Brief.tsx'
import { needs, toLookAtCount } from './flow-words.ts'
import { toLookAt } from './Questions.tsx'

const answer = (more: Partial<DrawnAnswer>): DrawnAnswer => ({
  row: 'a',
  name: 'Why us?',
  field: 'Answer',
  words: 'Because',
  needed: true,
  takes: 'words',
  options: [],
  says: null,
  wrong: null,
  from: 'defaults',
  savable: false,
  file: null,
  link: null,
  asks: null,
  ...more,
})

describe('the steps of a row’s flow (R16)', () => {
  it('reads what fits and what to mind off the start of a line', () => {
    expect(lines('✓ Python, since 2020\n! Starts at once\nHybrid\n\n- Pune')).toEqual([
      { is: 'fits', words: 'Python, since 2020' },
      { is: 'mind', words: 'Starts at once' },
      { is: null, words: 'Hybrid' },
      { is: null, words: 'Pune' },
    ])
  })

  it('puts forward only the questions worth a thought, the rest settled', () => {
    expect(toLookAt(answer({}))).toBe(false)
    expect(toLookAt(answer({ from: 'new' }))).toBe(true)
    expect(toLookAt(answer({ words: '' }))).toBe(true)
    expect(toLookAt(answer({ words: '', needed: false }))).toBe(false)
    expect(toLookAt(answer({ wrong: 'It takes a number' }))).toBe(true)
    expect(needs(answer({ words: '', takes: 'site' }))).toBe(false)
  })

  it('says how many answers go, and how many are for this one alone', () => {
    expect(toLookAtCount([answer({}), answer({ from: 'new' })], 'My answers')).toBe(
      '2 answers, 1 of them for this one alone',
    )
    expect(toLookAtCount([answer({})], 'My answers')).toBe('1 answer, from My answers')
  })
})
