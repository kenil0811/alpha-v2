// An application for one job that became Shortlisted: a row of its own each time, so a job taken
// twice shows twice.
export default async (alpha) => {
  const job = alpha.input.row
  await alpha.rows.land('Applications', [
    { key: `${job.id}-${Date.now()}-${Math.random()}`, values: { Job: String(job.values.Title) } },
  ])
  return { words: `Opened one for ${job.values.Title}.` }
}
