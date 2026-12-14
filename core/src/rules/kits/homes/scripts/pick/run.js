// The two homes that fit best, of those still to be decided, each with what counted for it.
export default async (alpha) => {
  const fits = []
  for (const h of (await alpha.rows.list('Homes')).filter((x) => x.values.Status === 'New')) {
    const fit = await alpha.rows.fit(h.id)
    if (!fit) continue
    if (fit.missed)
      await alpha.rows.compute(
        'Homes',
        h.id,
        { Status: 'Not for us', Why: `Misses ${fit.missed.line}` },
        {},
        {},
      )
    else fits.push({ h, fit })
  }
  fits.sort((a, b) => b.fit.order - a.fit.order)
  for (const { h } of fits.slice(0, 2))
    await alpha.rows.compute('Homes', h.id, { Status: 'Shortlisted' }, {}, {})
  return { words: fits.map(({ h }) => h.values.Address).join(', ') }
}
