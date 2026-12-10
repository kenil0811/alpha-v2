// The meeting notes whose words changed since their tasks were last proposed: each is marked with
// what it says now (Read for tasks), which hands it to the next step, where the workspace's agent
// proposes its tasks. A note that did not change is left alone, so its tasks are proposed once.
export function markOf(words) {
  let h = 5381
  for (const c of String(words ?? '')) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0
  return h.toString(16)
}

export default async (alpha) => {
  const fresh = (await alpha.rows.list('Notes')).filter(
    (n) =>
      n.values.Kind === 'Meeting' &&
      String(n.values.Note ?? '').trim() &&
      n.values['Read for tasks'] !== markOf(n.values.Note),
  )
  for (const n of fresh)
    await alpha.rows.compute(
      'Notes',
      n.id,
      { 'Read for tasks': markOf(n.values.Note) },
      { 'Read for tasks': 'what the note said when its tasks were proposed' },
    )
  return {
    words: fresh.length
      ? `${fresh.length} meeting note${fresh.length === 1 ? '' : 's'} to read for tasks.`
      : 'No meeting note changed.',
  }
}
