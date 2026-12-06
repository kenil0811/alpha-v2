// One source, as its row lists them (made up): its jobs land in Jobs once each, by title. A source
// that is down throws, as a board that does not answer would.
export default async (alpha) => {
  const row = alpha.input.row
  const listed = String(row.values.Lists ?? '')
  if (listed === 'down') throw new Error(`${row.name} did not answer`)
  const titles = listed
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  await alpha.rows.land(
    'Jobs',
    titles.map((t) => ({ key: t.toLowerCase(), values: { Title: t, Source: row.name } })),
  )
  return { words: `${titles.length} jobs listed.` }
}
