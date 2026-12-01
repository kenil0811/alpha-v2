// Alpha's page kit, the blocks a document reads best with: rows of a label and its value, a few
// items as bars with their share, and a paragraph set apart. Drawn in either look, from the
// window's variables, like every other block (kit.js).
//
//   {pairs: {title?, note?, items: [{label, value, unit?, note?, tone?, change?, open?}]}}
//   {bars: {title?, note?, items: [{label, value, unit?, note?, change?, open?}]}}
//   {callout: {title?, text, note?}}              text may be a list of paragraphs
//   {flow: {title?, note?, steps: [{label, note?, tone?, open?}]}}
//                                                 steps in order, each joined to the next
;(() => {
  const kit = window.alphaKit
  if (!kit) return
  const { el, styled, opener, sourceOf, tone, changes, titled, num } = kit.parts
  const { fmt } = kit
  const amount = (v) => num(v)

  // a label on the left, its value on the right, a few words after it
  kit.blocks.pairs = (p) => {
    const items = p.items ?? []
    const body = el(
      'div',
      { class: 'ak-pairs' },
      items.map((i) =>
        el(
          'div',
          {
            ...opener(i.open ?? sourceOf(i.value)),
            class: `ak-pair${(i.open ?? sourceOf(i.value)) ? ' ak-open' : ''}`,
          },
          [
            el('span', { class: 'ak-pair__label', text: String(i.label ?? '') }),
            el('span', { class: 'ak-pair__right' }, [
              el('span', {
                class: `ak-pair__value${tone(i.tone)}`,
                'data-value': true,
                text: fmt(i.value, i.unit),
              }),
              ...changes(i.change),
              i.note ? el('span', { class: 'ak-pair__note', text: String(i.note) }) : null,
            ]),
          ],
        ),
      ),
    )
    return titled(p.title, p.note, body, ' ak-bare')
  }

  // a few items side by side, each a bar as tall as its share of the largest
  kit.blocks.bars = (b) => {
    const items = (b.items ?? []).slice(0, 8)
    const top = Math.max(0, ...items.map((i) => amount(i.value)).filter((n) => !Number.isNaN(n)))
    const body = el(
      'div',
      { class: 'ak-bars' },
      items.map((i) => {
        const n = amount(i.value)
        const h = top > 0 && n > 0 ? Math.max(3, Math.round((n / top) * 100)) : 0
        const fill = styled(el('div', { class: 'ak-bar__fill' }), `height: ${h}%`)
        return el(
          'div',
          {
            ...opener(i.open ?? sourceOf(i.value)),
            class: `ak-bar${(i.open ?? sourceOf(i.value)) ? ' ak-open' : ''}`,
          },
          [
            el('div', { class: 'ak-bar__label', text: String(i.label ?? '') }),
            el('div', { class: 'ak-bar__track' }, [fill]),
            el('div', { class: 'ak-bar__value', 'data-value': true, text: fmt(i.value, i.unit) }),
            i.note ? el('div', { class: 'ak-bar__note', text: String(i.note) }) : null,
            ...changes(i.change),
          ],
        )
      }),
    )
    return titled(b.title, b.note, body, ' ak-bare')
  }

  // the steps of a piece of work in order, each a tile, the next marked as following it
  kit.blocks.flow = (f) => {
    const steps = f.steps ?? []
    const body = el(
      'ol',
      { class: 'ak-flow' },
      steps.map((s, i) =>
        el('li', { ...opener(s.open), class: `ak-step${s.open ? ' ak-open' : ''}` }, [
          el('span', { class: 'ak-step__n', text: String(i + 1) }),
          el('span', {
            class: `ak-step__label${tone(s.tone)}`,
            'data-value': true,
            text: String(s.label ?? ''),
          }),
          s.note ? el('span', { class: 'ak-step__note', text: String(s.note) }) : null,
        ]),
      ),
    )
    return titled(f.title, f.note, body, ' ak-bare')
  }

  // a paragraph or a few, set apart with a rule at their left
  kit.blocks.callout = (c) => {
    const paragraphs = (Array.isArray(c.text) ? c.text : [c.text])
      .map((t) => String(t ?? '').trim())
      .filter(Boolean)
    return el('section', { class: 'ak-callout' }, [
      c.title ? el('h3', { class: 'ak-title', text: String(c.title) }) : null,
      ...paragraphs.map((t) => el('p', { text: t })),
      c.note ? el('p', { class: 'ak-note', text: String(c.note) }) : null,
    ])
  }
})()
