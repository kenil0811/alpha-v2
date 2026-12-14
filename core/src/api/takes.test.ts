// What a form takes in a box, read from what it says of it, and which answers are one.
import { describe, expect, it } from 'vitest'
import { takesOf, unfit } from './takes.ts'

const why = (is: string, rule: string, choices: string, words: string) =>
  unfit(takesOf(is, rule, choices), words)

describe('what a form takes', () => {
  it('takes a number alone where it wants a number', () => {
    expect(why('A number', '', '', 'Open to discussion')).toMatch(/takes a number/)
    expect(why('A number', '', '', '35 lakh')).toMatch(/takes a number/)
    expect(why('A number', '', '', '3,500,000')).toMatch(/takes a number/)
    expect(why('A number', '', '', '3500000')).toBeNull()
    expect(why('A whole number', '', '', '5.5')).toMatch(/whole number/)
    expect(why('A number', '', '', '5.5')).toBeNull()
  })

  it('keeps it in the range the form gives, in the form’s own words', () => {
    const rule = 'Enter a whole number between 0 and 99'
    expect(why('A whole number', rule, '', '120')).toBe('It takes a number from 0 to 99')
    expect(why('A whole number', rule, '', '6')).toBeNull()
    expect(why('A number', 'Enter a decimal number larger than 0.0', '', '0')).toMatch(/above 0\.0/)
    expect(why('A number', 'Enter a decimal number larger than 0.0', '', '42')).toBeNull()
  })

  it('takes one of its own choices, whatever the case', () => {
    expect(why('One of its choices', '', 'Yes\nNo', 'Maybe')).toMatch(/one of its own/)
    expect(why('One of its choices', '', 'Yes\nNo', 'yes')).toBeNull()
  })

  it('turns nothing down for a list that was told and not listed, and never offers the telling', () => {
    const list = 'Every country with its code, such as:\nUnited Kingdom (+44)\nIndia (+91)'
    expect(why('One of its choices', '', list, 'France (+33)')).toBeNull()
    expect(takesOf('One of its choices', '', list).options).toEqual([])
    expect(takesOf('One of its choices', '', 'All of them\nNone').options).toHaveLength(2)
  })

  it('counts the characters where the form does', () => {
    expect(why('Words', 'At most 10 characters', '', 'far too many words')).toMatch(/10 characters/)
    expect(why('Words', 'at least 10 characters', '', 'short')).toMatch(/at least 10/)
    expect(why('Words', '', '', 'anything at all')).toBeNull()
  })

  it('says where one kept on the site is changed, and never turns a file’s name down', () => {
    const site = takesOf(
      'Kept on the site',
      'LinkedIn fills this in from your profile: https://www.linkedin.com/in/me/',
      '',
    )
    expect(site).toMatchObject({
      kind: 'site',
      says: 'LinkedIn fills this in from your profile',
      link: 'https://www.linkedin.com/in/me/',
    })
    expect(why('A file', 'PDF, 2 characters', '', 'Sam Arden.pdf')).toBeNull()
  })
})
