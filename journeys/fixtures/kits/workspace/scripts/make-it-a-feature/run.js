// An agreed proposal made a feature, on its button: a feature in Planned with the proposal's name,
// what it would do, and who raised it as its owner; the proposal says which feature it became.
export default async (alpha) => {
  const id = alpha.input?.row?.id
  const m = (await alpha.rows.list('New modules')).find((r) => r.id === id)
  if (!m) throw new Error('That proposal is not there any more.')
  const name = String(m.values.Name ?? '').trim() || 'This proposal'
  if (m.values.Became) throw new Error(`${name} is a feature already.`)
  if (m.values.State !== 'Agreed')
    throw new Error(`${name} is ${m.values.State ?? 'not agreed'}: agree on it first.`)
  const key = `from-${m.id}`
  await alpha.rows.land('Features', [
    {
      key,
      values: {
        Name: name,
        State: 'Planned',
        Owner: m.values['Raised by'] ?? null,
        Summary: m.values['What it would do'] ?? null,
      },
    },
  ])
  const f = (await alpha.rows.list('Features')).find((r) => r.key === key)
  if (f)
    await alpha.rows.compute(
      'New modules',
      m.id,
      { Became: f.id },
      { Became: 'the feature its button made' },
    )
  return { words: `${name} is a feature now, in Planned.` }
}
