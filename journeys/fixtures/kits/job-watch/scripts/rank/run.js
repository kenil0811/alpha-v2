// The jobs the sources added in this run, measured against Search rules: one that misses a line
// under Must have is Not a fit; the rest have their posting read, then score three for each line
// under Counts a lot they meet and one for each under Counts a little. A posting that does not
// open stops the step: a score read from half a posting is worse than none. Each line caught the
// jobs it acted on: a Must have line the jobs that missed it, the others the jobs that met them.
const said = (v) => String(v ?? '').toLowerCase()
function numberOf(line) {
  const n = Number(String(line.values.Value ?? '').replace(/[^\d.]/g, ''))
  if (!String(line.values.Value ?? '').trim() || Number.isNaN(n))
    throw new Error(
      `“${line.values.Line}” needs a number to measure ${line.values.Measures} against`,
    )
  return n
}
const TESTS = {
  Mentions: (v, l) =>
    said(l.values.Value)
      .split(',')
      .some((w) => said(v).includes(w.trim())),
  'Does not mention': (v, l) => !TESTS.Mentions(v, l),
  'At least': (v, l) => v != null && Number(v) >= numberOf(l),
  'At most': (v, l) => v != null && Number(v) <= numberOf(l),
}

function meets(job, line) {
  const test = TESTS[line.values.Test]
  if (!test) throw new Error(`Rank cannot measure “${line.values.Line}” yet`)
  return test(job[line.values.Measures], line)
}

export default async (alpha) => {
  const lines = await alpha.rows.list('Search rules')
  const under = (h) => lines.filter((l) => l.values.Need === h)
  const jobs = (alpha.input.handed?.added ?? []).filter((r) => r.table === 'Jobs')
  const out = []
  const caught = {}
  const caughtBy = (lines, j) => {
    for (const l of lines) caught[l.id] = [...(caught[l.id] ?? []), j.id]
  }
  for (const j of jobs) {
    const job = { ...j.values }
    const key = `${job.Title}|${job.Company}`.toLowerCase()
    const missed = under('Must have').filter((l) => !meets(job, l))
    if (missed.length) {
      caughtBy(missed, j)
      out.push({ key, row: j.id, values: { Fit: 'Not a fit', Score: 0 } })
      continue
    }
    const posting = await alpha.browser.open(job.Link)
    if (posting.status >= 400 || !posting.text.includes(job.Title))
      throw new Error(`the posting for ${job.Title} did not open (${posting.status})`)
    job.About = posting.text.replace(/\s+/g, ' ').slice(0, 280)
    const lot = under('Counts a lot').filter((l) => meets(job, l))
    const little = under('Counts a little').filter((l) => meets(job, l))
    caughtBy([...lot, ...little], j)
    const score = 3 * lot.length + little.length
    out.push({ key, row: j.id, values: { Fit: 'Fits', Score: score, About: job.About } })
  }
  if (out.length) await alpha.rows.land('Jobs', out)
  const fits = out.filter((o) => o.values.Fit === 'Fits').length
  return { words: `${out.length} ranked, ${fits} fit.`, caught }
}
