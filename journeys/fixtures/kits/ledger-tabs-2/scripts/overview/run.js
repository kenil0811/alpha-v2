// The Overview tab: the client's last three months, in a line, made each morning (kit API 6).
export default async function (alpha) {
  const { row } = alpha.input
  const months = await alpha.rows.list('Months', { client: row.id, last: 3 })
  const line = await alpha.words({ about: 'the client in one line', from: months })
  return alpha.tab.made({ line })
}
