// No standard block draws months along a line, each a dot with its figure: a timeline does.
// { timeline: { items: [{ label, value, open? }] } }: one dot per item, its label under it; a dot
// opens its row as any value does. Made up, for the tabs journeys (tabs on every row, step 5).
alphaKit.component('timeline', (data, kit) => {
  const items = Array.isArray(data.items) ? data.items : []
  const line = kit.place(kit.el('div', { class: 'ak-card' }), {
    display: 'grid',
    gridTemplateColumns: `repeat(${Math.max(1, items.length)}, 1fr)`,
    gap: 8,
  })
  for (const i of items) {
    const dot = kit.place(kit.el('div', { class: 'ak-stat__value ak-tone-good' }, ['●']), {
      height: 28,
    })
    const cell = kit.el('div', { ...kit.opener(i.open), class: 'ak-open' }, [
      dot,
      kit.el('div', { class: 'ak-note', text: String(i.label ?? '') }),
      kit.el('div', { text: kit.fmt(i.value) }),
    ])
    line.append(cell)
  }
  return line
})
