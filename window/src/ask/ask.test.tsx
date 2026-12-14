// ui-rules M10: what a module's workflows ask the person, drawn from what the core serves alone: a
// review, its document at the right and its answers at the foot, and the questions all at once.
import type { AskItemView, AskShown, FieldView } from '@alpha/core/api'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { placeOf } from '../place.ts'
import { AskQuestions } from './AskQuestions.tsx'
import { AskReview } from './AskReview.tsx'
import { askHref } from './href.ts'

const field = (name: string, kind: string, value: unknown, of?: string): AskShown => ({
  kind: 'field',
  field: {
    id: name,
    name,
    slug: name,
    kind,
    choices: [],
    tones: {},
    many: false,
  } as unknown as FieldView,
  value,
  ...(of ? { of } : {}),
})
const item = (more: Partial<AskItemView>): AskItemView => ({
  card: 'c_1',
  row: 'r_1',
  table: { id: 't_1', name: 'Applications' },
  name: 'Backend Developer at Quillstone',
  yes: 'Approve',
  no: 'Not for me',
  change: 'Make your changes',
  sites: ['jobs.example.com'],
  options: [],
  tick: null,
  shows: [],
  names: {},
  ...more,
})
const words = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
const answer = async () => undefined

describe('what a workflow asks the person (M10)', () => {
  it('lays a review out: facts under its name, words at the left, the document after, answers at the foot', () => {
    const shows: AskShown[] = [
      field('Place', 'text', 'Pune (hybrid)'),
      field('Form', 'link', 'https://jobs.example.com/apply/1'),
      field(
        'Why it is here',
        'text',
        'It builds the services that move money for small shops, in Go.',
      ),
      {
        kind: 'part',
        table: { id: 't_2', name: 'Form answers' },
        groups: [
          {
            name: 'Written for this job',
            fold: false,
            items: [{ row: 'a', name: 'Why us?', field: 'Answer', words: 'Because.' }],
          },
          {
            name: 'Same as always',
            fold: true,
            items: [{ row: 'b', name: 'Full name', field: 'Answer', words: 'Sam Arden' }],
          },
        ],
      },
      { kind: 'files', name: 'Resume', files: [{ hash: 'h', name: 'Resume.pdf', pdf: true }] },
      field('What changed', 'text', 'Fernleaf: “Built the payments ledger in Go” now comes first.'),
    ]
    const html = renderToString(
      createElement(AskReview, { items: [item({ shows })], at: null, help: '', onAnswer: answer }),
    )
    const said = words(html)
    const order = [
      'Backend Developer at Quillstone',
      'Pune (hybrid)',
      'Form',
      'Why it is here',
      'Written for this job',
      'Why us?',
      'Same as always',
      'What changed',
      'Approve sends it on jobs.example.com as you',
      'Not for me',
      'Say what to change',
      'Approve and send',
    ]
    expect(
      order
        .map((w) => said.indexOf(w))
        .every((at, i, all) => at >= 0 && (i === 0 || at > (all[i - 1] ?? 0))),
    ).toBe(true)
    expect(html).toContain('<details')
  })

  it('asks each question once, with who waits on it, its answers to press and its tick', () => {
    const q = item({
      name: 'What is your notice period?',
      options: ['1 month', '2 months'],
      tick: { field: 'Use it for every application', on: true },
      shows: [field('Asked by', 'relation', ['x', 'y'], 'Applications')],
      names: { x: 'Backend Developer at Quillstone', y: 'AI Engineer at Larkfield' },
    })
    const said = words(
      renderToString(createElement(AskQuestions, { items: [q], help: '', onAnswer: answer })),
    )
    expect(said).toContain('1 answer moves 2 applications on')
    expect(said).toContain('For Backend Developer at Quillstone and AI Engineer at Larkfield')
    expect(said).toMatch(/1 month .*2 months .*Save .*Use it for every application/)
  })

  it('has an address of its own, which opens on one row', () => {
    const to = askHref('m_1', { automation: 'sch_1', step: 'Look it over' }, 'r_1')
    expect(placeOf(to)).toMatchObject({
      at: 'module',
      id: 'm_1',
      ask: { automation: 'sch_1', step: 'Look it over', row: 'r_1' },
    })
  })
})
