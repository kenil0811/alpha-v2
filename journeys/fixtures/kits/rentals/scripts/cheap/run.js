// Counts the listings at or under the lowest ceiling the sources name.
const amount = (v) => Number(v && typeof v === 'object' ? v.amount : v)

export default async function (alpha) {
  const sources = await alpha.rows.list('Rental sources')
  const ceilings = sources.map((s) => amount(s.values.Ceiling)).filter((n) => n > 0)
  const ceiling = ceilings.length ? Math.min(...ceilings) : Number.POSITIVE_INFINITY
  const listings = await alpha.rows.list('Rental listings')
  const cheap = listings.filter((l) => amount(l.values['Rent per month']) <= ceiling)
  return { cheap: cheap.length }
}
