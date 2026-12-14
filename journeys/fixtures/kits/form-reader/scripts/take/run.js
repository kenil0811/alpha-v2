// The person's answer put in the form that asked it, and its job moved on: its form read further
// where it was read only in part.
export default async (alpha) => {
  for (const { id } of alpha.input.approved ?? []) {
    const q = (await alpha.rows.list('Questions for you')).find((x) => x.id === id)
    if (!q) continue
    await alpha.rows.compute(
      'Form answers',
      q.key,
      { Answer: q.values.Answer },
      { Answer: 'the person’s answer' },
      {},
    )
    const open = (await alpha.rows.list('Questions for you')).some((x) => x.values.State === 'Open')
    for (const job of open ? [] : [q.values['Asked by']].flat()) {
      const read = (await alpha.rows.list('Jobs')).find((j) => j.id === job)?.values['Form read']
      await alpha.rows.compute(
        'Jobs',
        job,
        { Stage: read === 'To the end' ? 'Review' : 'Getting ready' },
        { Stage: 'nothing left to ask' },
        {},
      )
    }
  }
  return { words: 'Taken.' }
}
