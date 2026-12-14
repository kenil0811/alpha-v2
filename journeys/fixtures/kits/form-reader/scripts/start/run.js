// The made-up person's resume, put on the job being got ready.
export default async (alpha) => {
  const resume = (await alpha.documents.list()).find((d) => /resume/i.test(d.name))
  if (resume) await alpha.documents.place(resume.file, 'Jobs', alpha.input.row.id, 'Resume')
  await alpha.rows.compute(
    'Jobs',
    alpha.input.row.id,
    { Stage: 'Getting ready' },
    { Stage: 'being got ready' },
    {},
  )
  return { words: 'Started.' }
}
