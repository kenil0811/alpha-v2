// The mic in a message box: in every box where a person writes to Alpha, shown only in Alpha's
// Mac app; spoken words land in the box where the caret was, as if typed, with a space either side
// where one is needed; nothing heard changes nothing, and nothing is sent by speaking.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { macCall } from '../macApp.ts'
import { Speak, spokenInto } from './speak.tsx'

const SRC = join(import.meta.dirname, '..')

describe('the mic in a message box (ui-rules A3)', () => {
  it('sits in every message box: a conversation, Home and New module', () => {
    for (const f of ['Composer.tsx', 'Home.tsx', 'NewModule.tsx'])
      expect(readFileSync(join(SRC, f), 'utf8'), f).toMatch(/<Speak\b/)
  })

  it('is not there outside the Mac app: a browser tab or a server Alpha', () => {
    const html = renderToString(
      <Speak area={createRef()} words="" setWords={() => {}} onProblem={() => {}} />,
    )
    expect(html).toBe('')
  })

  it('takes nothing down outside the Mac app: a call there is refused, never thrown', async () => {
    let thrown = false
    const call = (() => {
      try {
        return macCall('listen_cancel')
      } catch {
        thrown = true
        return Promise.resolve()
      }
    })()
    await expect(call).rejects.toThrow('Only Alpha’s Mac app does this.')
    expect(thrown).toBe(false)
  })

  it('never sends: it only sets the box’s words', () => {
    const part = readFileSync(join(SRC, 'ui', 'speak.tsx'), 'utf8')
    expect(part).not.toMatch(/api\.|\/api\/say|fetch\(/)
  })
})

describe('spoken words in the box', () => {
  it('fill an empty box', () => {
    expect(spokenInto('', { start: 0, end: 0 }, ' Call the bakery. ')).toEqual({
      words: 'Call the bakery.',
      caret: 16,
    })
  })

  it('go where the caret was, spaced from the words either side', () => {
    expect(
      spokenInto('Ask Priya then send it', { start: 9, end: 9 }, 'to call the bakery'),
    ).toEqual({
      words: 'Ask Priya to call the bakery then send it',
      caret: 28,
    })
    expect(spokenInto('Hello ', { start: 6, end: 6 }, 'there')).toEqual({
      words: 'Hello there',
      caret: 11,
    })
  })

  it('take the place of what was picked', () => {
    expect(spokenInto('Call Bob today', { start: 5, end: 8 }, 'Priya')).toEqual({
      words: 'Call Priya today',
      caret: 10,
    })
  })

  it('leave the box as it was when nothing was heard', () => {
    expect(spokenInto('Draft', { start: 5, end: 5 }, '  ')).toEqual({ words: 'Draft', caret: 5 })
  })
})
