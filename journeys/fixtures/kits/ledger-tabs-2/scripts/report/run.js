// The Report tab for one client and one month: its figures from Months, and three sentences on
// what moved, written by the model from those figures alone (kit API 6, the tabs doc's call 45).
export default async function (alpha) {
  const { row, choice } = alpha.input
  // a client with no month to pick is not one this tab can be made for yet; a month picked and
  // gone since is a make that failed
  if (!choice.month) return alpha.tab.cannot(`${row.name} has no months yet.`)
  const month = await alpha.rows.one('Months', { client: row.id, month: choice.month })
  if (!month) throw new Error(`No ${choice.month} for ${row.name} in Months.`)
  // the model sees names and figures, never a row's id: the month, and the one before it
  const months = (await alpha.rows.list('Months')).filter((m) =>
    [].concat(m.values.client ?? []).includes(row.id),
  )
  const at = months.findIndex((m) => m.id === month.id)
  const figures = (m) =>
    m && { month: m.values.month, revenue: m.values.revenue, costs: m.values.costs }
  const moved = await alpha.words({
    about: `what moved this month for ${row.name}, in three sentences`,
    from: { client: row.name, month: figures(month), before: figures(months[at - 1]) ?? null },
  })
  return alpha.tab.made({
    revenue: alpha.source.row(month, 'revenue'),
    costs: alpha.source.row(month, 'costs'),
    moved,
  })
}
