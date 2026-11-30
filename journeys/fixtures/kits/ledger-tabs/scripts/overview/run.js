// The Overview tab: the client's last three months, in a line, made each morning (kit API 6).
export default async function (alpha) {
  const { row } = alpha.input
  const all = await alpha.rows.list('Months')
  const months = all.filter((m) => [].concat(m.values.client ?? []).includes(row.id)).slice(-3)
  const line = await alpha.words({ about: 'the client in one line', from: months })
  return alpha.tab.made({ line })
}
