// A module's custom components are held by the page walls (tabs on every row, step 5): each
// registers the one block its file is named for, draws with the kit's look alone, and reaches
// nothing outside its page.

import { componentProblems } from '@alpha/kit-sdk'
import { describe, expect, it } from 'vitest'

const ok = `// No standard block draws a timeline.
alphaKit.component('timeline', (data, kit) => kit.place(kit.el('div', { class: 'ak-card' }), { width: 40 }))`

describe('a custom component', () => {
  it('passes when it registers its own block and draws with the kit', () => {
    expect(componentProblems('components/timeline.js', ok)).toEqual([])
  })
  it('must register the block its file is named for', () => {
    expect(componentProblems('components/stages.js', ok)).toEqual([
      "components/stages.js must register its block as alphaKit.component('stages', …).",
    ])
  })
  it('never brings a look of its own', () => {
    const bad = (code: string) => componentProblems('components/timeline.js', `${ok}\n${code}`)
    expect(bad("node.style.color = 'red'")[0]).toMatch(/a script setting a style/)
    expect(bad("kit.el('b', { style: 'color: red' })")[0]).toMatch(/sets a style/)
    expect(bad("const c = '#ff0000'")[0]).toMatch(/a colour written out/)
    expect(bad("const f = 'font-family: Comic Sans'")[0]).toMatch(/a font of its own/)
  })
  it('reaches nothing outside its page', () => {
    expect(
      componentProblems('components/timeline.js', `${ok}\nfetch('https://a.example')`)[0],
    ).toMatch(/reaches outside its page/)
  })
})
