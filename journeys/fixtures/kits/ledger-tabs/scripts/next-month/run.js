// A client's next month, its figures copied from their last one: a row button, also drawn in the
// Overview tab (tabs on every row, step 4). Made up.
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export default async function (alpha) {
  const { row } = alpha.input
  const months = await alpha.rows.list('Months', { client: row.id })
  const last = months.at(-1)
  if (!last) return { words: 'There is no month to copy from yet.' }
  const [name, year] = String(last.values.month).split(' ')
  const at = MONTHS.indexOf(name)
  const next = at === 11 ? `January ${Number(year) + 1}` : `${MONTHS[at + 1]} ${year}`
  await alpha.rows.land('Months', [
    {
      key: `${row.id}:${next}`,
      values: {
        client: row.id,
        month: next,
        revenue: last.values.revenue,
        costs: last.values.costs,
      },
    },
  ])
  return { words: `Added ${next}.` }
}
