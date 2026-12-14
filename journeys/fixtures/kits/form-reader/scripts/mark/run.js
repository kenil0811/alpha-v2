// The job marked Applied, only where its form was sent (alpha.input.sent).
export default async (alpha) => {
  for (const r of alpha.input.sent ?? [])
    await alpha.rows.compute('Jobs', r.id, { Stage: 'Applied' }, { Stage: 'sent as approved' }, {})
  return { words: `${(alpha.input.sent ?? []).length} marked Applied.` }
}
