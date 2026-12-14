// Each question of the form left with no answer, or with one the form would not take, made one for the
// person; a job with none goes to their review.
const fits = (v) => !/number/i.test(v.Takes ?? '') || /^\d+(\.\d+)?$/.test(String(v.Answer))

export default async (alpha) => {
  const said = []
  for (const job of (alpha.input.handed?.changed ?? []).filter((r) => r.table === 'Jobs')) {
    const open = (await alpha.rows.list('Form answers')).filter(
      (r) => [r.values.Job].flat().includes(job.id) && (!r.values.Answer || !fits(r.values)),
    )
    for (const r of open)
      if (r.values.Answer)
        await alpha.rows.compute(
          'Form answers',
          r.id,
          { Answer: '' },
          { Answer: 'the form would not take it' },
          {},
        )
    await alpha.rows.land(
      'Questions for you',
      open.map((r) => ({
        key: r.id,
        values: {
          Question: r.values.Question,
          Choices: r.values.Choices ?? '',
          State: 'Open',
          'Asked by': [job.id],
        },
      })),
    )
    await alpha.rows.compute(
      'Jobs',
      job.id,
      { Stage: open.length ? 'Questions' : 'Review' },
      { Stage: 'what its form still needs' },
      {},
    )
    said.push(`${job.name}: ${open.length} to ask`)
  }
  return { words: `${said.join('; ')}.` }
}
