// The answers for one made-up job, drafted from what is known of a made-up person, and their resume
// put on the job.
export default async (alpha) => {
  const row = alpha.input.row ?? alpha.input.handed.changed[0]
  const why = alpha.input.change
    ? `Quillstone moves money for small shops, and ${alpha.input.change}.`
    : 'Quillstone moves money for small shops, and I have kept payment services running for four years.'
  const resume = (await alpha.documents.list()).find((d) => /resume/i.test(d.name))
  if (resume) await alpha.documents.place(resume.file, 'Jobs', row.id, 'Resume')
  await alpha.rows.compute(
    'Jobs',
    row.id,
    {
      Answers: [
        'Full name: Sam Arden',
        'Email: sam@arden.example',
        `Why Quillstone?: ${why}`,
        'Notice period: 1 month',
      ].join('\n'),
    },
    { Answers: 'drafted from the resume' },
    {},
  )
  return { words: `Prepared ${row.name}.` }
}
