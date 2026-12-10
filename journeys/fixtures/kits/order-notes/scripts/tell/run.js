// One email to the supplier through the owner's Gmail: the first waits for the owner's yes.
export default async (alpha) => {
  const [mail] = await alpha.connections.list('gmail')
  if (!mail) return { words: 'No Gmail is connected.' }
  await alpha.connections.act(mail.id, 'send', {
    to: 'orders@harbor-mills.example',
    subject: 'Flour for this week',
    body: 'Please send 12 bags of bread flour and 4 of rye.',
  })
  return { words: 'Told the supplier.' }
}
