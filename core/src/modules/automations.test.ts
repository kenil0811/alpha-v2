// When an automation next runs, as Today's "Coming up" shows it.

import { AutomationFront } from '@alpha/kit-sdk'
import { describe, expect, it } from 'vitest'
import { nextRun, whenWords } from './automations.ts'

const at = (s: string) => new Date(s).getTime()

describe('an automation’s next run', () => {
  it('is tomorrow at its hour when it ran today', () => {
    const next = nextRun(
      { every: 'day', at: '07:00' },
      '2026-10-20T10:04:00',
      at('2026-10-20T13:00:00'),
    )
    expect(next?.getDate()).toBe(21)
    expect(next?.getHours()).toBe(7)
  })

  it('is today at its hour when that has not come yet', () => {
    const next = nextRun(
      { every: 'day', at: '18:00' },
      '2026-10-19T18:00:00',
      at('2026-10-20T13:00:00'),
    )
    expect(next?.getDate()).toBe(20)
    expect(next?.getHours()).toBe(18)
  })

  it('is now when it never ran and its hour has passed', () => {
    const now = at('2026-10-20T13:00:00')
    expect(nextRun({ every: 'day', at: '07:00' }, null, now)?.getTime()).toBe(now)
  })

  it('is an hour after the last for an hourly one', () => {
    const next = nextRun({ every: 'hour' }, '2026-10-20T12:30:00', at('2026-10-20T13:00:00'))
    expect(next?.getTime()).toBe(at('2026-10-20T13:30:00'))
  })

  it('follows an automation', () => {
    const next = nextRun({ cron: '0 9 * * 1' }, null, at('2026-10-20T13:00:00')) // Mondays at 9
    expect(next?.getDay()).toBe(1)
    expect(next?.getHours()).toBe(9)
  })

  it('has no time when it runs on changes', () => {
    expect(nextRun({ changes: 'Deals' }, null, Date.now())).toBeNull()
  })
})

describe('a pattern in words', () => {
  it('says the common ones as a person would, and any other as it is', () => {
    const words = (cron: string) => whenWords({ cron })
    expect(words('0 */2 * * *')).toBe('every 2 hours')
    expect(words('15 */4 * * *')).toBe('every 4 hours, 15 minutes past')
    expect(words('0 * * * *')).toBe('every hour')
    expect(words('0 9,13,17 * * *')).toBe('every day at 09:00, 13:00 and 17:00')
    expect(words('30 7 * * 1-5')).toBe('every weekday at 07:30')
    expect(words('*/20 8-18 * * *')).toBe('on the pattern */20 8-18 * * *')
  })
})

describe('a row’s button (a row trigger)', () => {
  const t = { row: 'Deals', button: 'Send a reminder' }
  it('reads as a button on the table’s rows, in words', () => {
    expect(whenWords(t)).toBe('when someone presses Send a reminder on a deal')
    expect(AutomationFront.safeParse({ trigger: t, runs: { script: 'remind.js' } }).success).toBe(
      true,
    )
  })
  it('is never due by itself, and has no next run', () => {
    expect(nextRun(t, null, Date.now())).toBeNull()
  })
})

describe('a row becoming a state, in words', () => {
  it('names one row in its table’s own word', () => {
    expect(whenWords({ in: 'Jobs', becomes: 'Shortlisted' })).toBe('when a job becomes Shortlisted')
    expect(whenWords({ in: 'Entries', becomes: 'Approved' })).toBe('when an entry becomes Approved')
    expect(whenWords({ in: 'Boxes', becomes: 'Sent' })).toBe('when a box becomes Sent')
  })
})
