// Measures each bid against the Must have criteria: a price at most or at least a number, a region
// one of some, words mentioned. A criterion Alpha judges is not read here, so it can't tell.
const num = (v) => Number(String(v ?? '').replace(/[^0-9.]/g, ''))
const list = (v) =>
  String(v ?? '')
    .split(/,|\bor\b/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)
const fieldOf = (bid, field) => {
  const v = bid.values[field]
  return v && typeof v === 'object' && 'amount' in v ? v.amount : v
}

function test(c, bid) {
  const v = fieldOf(bid, c.values.Measures)
  if (v === undefined || v === null || v === '') return null
  switch (c.values.Test) {
    case 'At most':
      return Number(v) <= num(c.values.Value)
    case 'At least':
      return Number(v) >= num(c.values.Value)
    case 'Is one of':
      return list(c.values.Value).includes(String(v).toLowerCase())
    case 'Is not one of':
      return !list(c.values.Value).includes(String(v).toLowerCase())
    case 'Mentions':
      return String(v).toLowerCase().includes(String(c.values.Value).toLowerCase())
    case 'Does not mention':
      return !String(v).toLowerCase().includes(String(c.values.Value).toLowerCase())
    default:
      return null
  }
}

export default async function (alpha) {
  const criteria = (await alpha.rows.list('Bid criteria')).filter(
    (c) => c.values.Need === 'Must have',
  )
  const bids = await alpha.rows.list('Bids')
  const counts = { Fits: 0, "Can't tell": 0, 'Does not fit': 0 }
  for (const bid of bids) {
    const results = criteria.map((c) => ({ c, ok: test(c, bid) }))
    const failed = results.filter((r) => r.ok === false)
    const unknown = results.filter((r) => r.ok === null)
    const fit = failed.length ? 'Does not fit' : unknown.length ? "Can't tell" : 'Fits'
    const why = failed.length
      ? `Fails: ${failed.map((r) => r.c.values.Line).join('; ')}`
      : unknown.length
        ? `Can't tell: ${unknown.map((r) => r.c.values.Line).join('; ')}`
        : 'Passes every Must have.'
    counts[fit]++
    if (bid.values.Fit !== fit || bid.values.Why !== why)
      await alpha.rows.compute('Bids', bid.id, { Fit: fit, Why: why })
  }
  for (const c of criteria) {
    const pass = bids.filter((b) => test(c, b) === true).length
    const fail = bids.filter((b) => test(c, b) === false).length
    const found = `${pass} pass, ${fail} fail, ${bids.length - pass - fail} can't tell`
    if (c.values['Last measure'] !== found)
      await alpha.rows.compute('Bid criteria', c.id, { 'Last measure': found })
  }
  return {
    words: `${counts.Fits} fit, ${counts['Does not fit']} do not, ${counts["Can't tell"]} can't tell.`,
  }
}
