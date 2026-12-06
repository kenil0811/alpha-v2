// One source of Sources, read as the person would: a board's list of jobs (every page of it) or a
// careers page's open roles. Each job lands in Jobs once, found by its title and company, so a job
// two boards list is one job. A source that does not answer throws, and the step goes on with the
// rest.
const BOARD = {
  list: '.hb-job',
  fields: {
    title: { css: '.hb-title' },
    link: { css: '.hb-title', attr: 'href' },
    company: { css: '.hb-company' },
    location: { css: '.hb-location' },
    salary: { css: '.hb-salary' },
  },
  next: '.hb-next',
}
const CAREERS = {
  list: '.role',
  fields: {
    title: { css: 'h3 a' },
    link: { css: 'h3 a', attr: 'href' },
    location: { css: 'dd:nth-of-type(1)' },
    salary: { css: 'dd:nth-of-type(2)' },
  },
}

// The lowest figure a salary names: £90,000 – £100,000 is 90000, £80k–£90k is 80000.
function payOf(salary) {
  const m = /(\d[\d,.]*)\s*(k)?/i.exec(salary ?? '')
  if (!m) return null
  const n = Number(m[1].replace(/,/g, ''))
  return m[2] ? n * 1000 : n
}

export default async (alpha) => {
  const source = alpha.input.row
  const address = source.values.Address
  const page = await alpha.browser.open(address)
  if (page.status >= 400) throw new Error(`${address} answered ${page.status}`)
  const careers = source.values.Kind === 'Careers page'
  const { items } = await alpha.browser.extract(address, careers ? CAREERS : BOARD)
  if (!items.length) throw new Error(`no jobs are listed at ${address}: the page has changed`)
  const fresh = []
  for (const i of items) {
    const company = careers ? source.values.Name : i.company
    if (await alpha.rows.one('Jobs', { Title: i.title, Company: company })) continue
    const link = new URL(i.link, address).href
    fresh.push({
      key: `${i.title}|${company}`.toLowerCase(),
      url: link,
      values: {
        Title: i.title,
        Company: company,
        Location: i.location,
        Salary: i.salary,
        Pay: payOf(i.salary),
        Link: link,
      },
    })
  }
  if (fresh.length) await alpha.rows.land('Jobs', fresh)
  return { words: `${items.length} listed, ${fresh.length} new.` }
}
