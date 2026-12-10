// Wakes the workspace's agent only for the meeting notes the step before marked: what each says,
// and the features and issues it is about.
export default async (alpha) => {
  const notes = (alpha.input?.handed?.changed ?? []).filter((r) => r.table === 'Notes')
  if (!notes.length) return { wake: false }
  return {
    wake: true,
    found: notes.map((n) => ({
      note: n.name,
      id: n.id,
      date: n.values.Date ?? null,
      words: n.values.Note ?? '',
      features: n.values.Features ?? [],
      issues: n.values.Issues ?? [],
    })),
  }
}
