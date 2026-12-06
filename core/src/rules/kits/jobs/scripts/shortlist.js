// The jobs ranked in this run that scored three or more, marked Shortlisted.
export default async (alpha) => {
  const ranked = [...(alpha.input.handed?.added ?? []), ...(alpha.input.handed?.changed ?? [])]
  const best = ranked.filter((r) => r.table === 'Jobs' && Number(r.values.Score) >= 3)
  await alpha.rows.land(
    'Jobs',
    best.map((j) => ({
      key: String(j.values.Title).toLowerCase(),
      row: j.id,
      values: { Status: 'Shortlisted' },
    })),
  )
  return { words: `${best.length} shortlisted.` }
}
