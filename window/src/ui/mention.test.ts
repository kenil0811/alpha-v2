// The tagging box: a mention reads as its name in the box and is kept as a link; typing inside one
// turns it into words, a delete that reaches one takes it whole, and a pick puts a tag in place of
// what was typed.
import { describe, expect, it } from 'vitest'
import { keptOf, picked, piecesOf, plainOf, typed } from './mention.tsx'

const kept = 'Hi [@Kenil](person:p_1), see [Sign Maker](row:r_1).'

describe('the tagging box', () => {
  it('shows names, never links, and keeps the words as they were', () => {
    const p = piecesOf(kept)
    expect(plainOf(p)).toBe('Hi @Kenil, see Sign Maker.')
    expect(keptOf(p)).toBe(kept)
  })
  it('types around a mention and keeps it', () => {
    const p = piecesOf(kept)
    const out = typed(p, 'Hi there @Kenil, see Sign Maker.', 'Hi there'.length)
    expect(keptOf(out.pieces)).toBe('Hi there [@Kenil](person:p_1), see [Sign Maker](row:r_1).')
  })
  it('takes a mention whole when a backspace reaches it', () => {
    const p = piecesOf(kept)
    const out = typed(p, 'Hi @Keni, see Sign Maker.', 'Hi @Keni'.length)
    expect(keptOf(out.pieces)).toBe('Hi , see [Sign Maker](row:r_1).')
    expect(out.caret).toBe('Hi '.length)
  })
  it('turns a mention into words when typed inside', () => {
    const p = piecesOf(kept)
    const out = typed(p, 'Hi @Kenxil, see Sign Maker.', 'Hi @Kenx'.length)
    expect(keptOf(out.pieces)).toBe('Hi @Kenxil, see [Sign Maker](row:r_1).')
  })
  it('puts a picked mention in place of the @ and the letters typed', () => {
    const p = piecesOf('Ask @ke about it')
    const out = picked(p, 4, 7, { text: '@Kenil', link: 'person:p_1' })
    expect(keptOf(out.pieces)).toBe('Ask [@Kenil](person:p_1) about it')
    const end = picked(piecesOf('Ask @ke'), 4, 7, { text: '@Kenil', link: 'person:p_1' })
    expect(keptOf(end.pieces)).toBe('Ask [@Kenil](person:p_1) ')
    expect(end.caret).toBe('Ask @Kenil '.length)
  })
})
