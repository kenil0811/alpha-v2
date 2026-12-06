// The best of the jobs this run found that fit, at most three, each scoring three or more: marked
// Shortlisted, for whatever picks them up.
export default async (alpha) => {
  const h = alpha.input.handed ?? { added: [], changed: [] }
  const best = [...h.added, ...h.changed]
    .filter((r) => r.table === 'Jobs' && r.values.Fit === 'Fits' && Number(r.values.Score) >= 3)
    .sort((a, b) => Number(b.values.Score) - Number(a.values.Score))
    .slice(0, 3)
  if (best.length)
    await alpha.rows.land(
      'Jobs',
      best.map((j) => ({
        key: `${j.values.Title}|${j.values.Company}`.toLowerCase(),
        row: j.id,
        values: { Status: 'Shortlisted' },
      })),
    )
  return {
    words: `${best.length} shortlisted${best.length ? `: ${best.map((j) => j.name).join(', ')}` : ''}.`,
  }
}
