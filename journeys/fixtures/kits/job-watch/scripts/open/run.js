// An application for one job that became Shortlisted, whoever shortlisted it.
export default async (alpha) => {
  const job = alpha.input.row
  await alpha.rows.land('Applications', [
    { key: `application-${job.id}-${Date.now()}`, values: { Job: job.id } },
  ])
  return { words: `Opened one for ${job.name}.` }
}
