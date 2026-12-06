// The opening line of each application opened in this run, from the job it is for.
export default async (alpha) => {
  const opened = (alpha.input.handed?.added ?? []).filter((r) => r.table === 'Applications')
  const notes = []
  for (const a of opened) {
    const id = [a.values.Job].flat()[0]
    const job = (await alpha.rows.list('Jobs')).find((j) => j.id === id)
    if (!job) continue
    notes.push({
      key: `note-${a.id}`,
      row: a.id,
      values: { Note: `I am writing about the ${job.values.Title} role at ${job.values.Company}.` },
    })
  }
  if (notes.length) await alpha.rows.land('Applications', notes)
  return { words: `${notes.length} cover note${notes.length === 1 ? '' : 's'} begun.` }
}
