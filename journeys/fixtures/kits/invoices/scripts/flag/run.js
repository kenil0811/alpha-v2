// Marks each invoice over 5,000 as needing the owner's approval, and any other as fine.
const amountOf = (v) =>
  v && typeof v === 'object' && 'amount' in v ? Number(v.amount) : Number(v ?? 0)

export default async function (alpha) {
  const invoices = await alpha.rows.list('Invoices')
  let flagged = 0
  for (const invoice of invoices) {
    const approval = amountOf(invoice.values.Amount) > 5000 ? 'Needs approval' : 'Fine'
    if (approval === 'Needs approval') flagged++
    if (invoice.values.Approval !== approval)
      await alpha.rows.compute('Invoices', invoice.id, { Approval: approval })
  }
  return { words: `${flagged} need approval.` }
}
