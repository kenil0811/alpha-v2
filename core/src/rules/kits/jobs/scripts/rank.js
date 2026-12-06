// The jobs the sources added in this run, scored: a data job counts a lot.
export default async (alpha) => {
  const jobs = (alpha.input.handed?.added ?? []).filter((r) => r.table === 'Jobs')
  await alpha.rows.land(
    'Jobs',
    jobs.map((j) => ({
      key: String(j.values.Title).toLowerCase(),
      row: j.id,
      values: { Score: /data/i.test(String(j.values.Title)) ? 3 : 1 },
    })),
  )
  return { words: `${jobs.length} ranked.` }
}
