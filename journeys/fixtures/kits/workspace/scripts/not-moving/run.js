// Marks a feature in Building, or an open issue, that nobody changed for seven days: Not moving on
// its row, which its card shows. No model: the row as it is now is set beside the row as it was
// when last looked at (Seen as), and the day it last changed is kept in Last moved. A row that is
// no longer in Building, or is closed, loses the mark.
const MINE = ['Moving', 'Last moved', 'Seen as', 'Open issues']
const DAYS = 7

// a short mark of what a row holds, its own fields only, in a fixed order
export function fingerprint(values) {
  const own = Object.keys(values)
    .filter((k) => !MINE.includes(k))
    .sort()
    .map((k) => [k, values[k] ?? null])
  let h = 5381
  for (const c of JSON.stringify(own)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0
  return h.toString(16)
}

// the firm's own day, not UTC's
const today = () => new Date().toLocaleDateString('en-CA')
const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

async function mark(alpha, table, active) {
  let quiet = 0
  for (const r of await alpha.rows.list(table)) {
    const seen = fingerprint(r.values)
    const now = today()
    // changed since it was last looked at: it moved today; looked at for the first time: the day
    // it last changed
    const last =
      r.values['Seen as'] === seen
        ? (r.values['Last moved'] ?? now)
        : r.values['Seen as']
          ? now
          : String(r.updatedAt ?? now).slice(0, 10)
    const still = active(r.values) && daysFrom(last, now) >= DAYS
    if (still) quiet++
    const want = { Moving: still ? 'Not moving' : null, 'Last moved': last, 'Seen as': seen }
    if (Object.entries(want).every(([k, v]) => (r.values[k] ?? null) === v)) continue
    await alpha.rows.compute(
      table,
      r.id,
      want,
      {
        Moving: `not changed for ${DAYS} days while it is open`,
        'Last moved': 'the last day its own fields changed',
        'Seen as': 'what its own fields held when last looked at',
      },
      still ? { Moving: `Unchanged since ${last}.` } : {},
    )
  }
  return quiet
}

export default async (alpha) => {
  const features = await mark(alpha, 'Features', (v) => v.State === 'Building')
  const issues = await mark(alpha, 'Issues', (v) => v.State === 'Open' || v.State === 'Being fixed')
  const n = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`
  return {
    words:
      features || issues
        ? `Not moving: ${n(features, 'feature')} in Building and ${n(issues, 'open issue')}.`
        : 'Everything open moved in the last seven days.',
  }
}
