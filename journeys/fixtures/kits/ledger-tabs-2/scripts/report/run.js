// The Report tab for one client and one month: its figures from Months, and three sentences on
// what moved, written by the model from those figures alone (kit API 6, the tabs doc's call 45).
export default async function (alpha) {
  const { row, choice } = alpha.input
  const month = await alpha.rows.one('Months', { client: row.id, month: choice.month })
  if (!month) return alpha.tab.cannot(`No ${choice.month} for ${row.values.Client} yet.`)
  const moved = await alpha.words({
    about: 'what moved this month, in three sentences',
    from: month,
  })
  return alpha.tab.made({
    revenue: alpha.source.row(month, 'Revenue'),
    costs: alpha.source.row(month, 'Costs'),
    moved,
  })
}
