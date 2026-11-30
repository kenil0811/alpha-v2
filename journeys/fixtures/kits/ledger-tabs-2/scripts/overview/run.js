// The Overview tab: the client's last three months, in a line, made each morning (kit API 6).
export default async function (alpha) {
  const { row } = alpha.input
  const months = (await alpha.rows.list('Months', { client: row.id })).slice(-3)
  const line = await alpha.words({
    about: `${row.name} in one line`,
    from: months.map((m) => ({
      month: m.values.month,
      revenue: m.values.revenue,
      costs: m.values.costs,
    })),
  })
  // the last three months' revenue, worked out by Alpha from those rows
  return alpha.tab.made({ line, revenue: alpha.source.sum(months, 'revenue') })
}
