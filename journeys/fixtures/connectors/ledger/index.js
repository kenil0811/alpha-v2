// A made-up business system for the journey a-file-from-a-conversation (files step 3): a firm's
// books with 12,000 made-up customers and 3,000 made-up invoices of two or three lines each, made
// here in code so the same rows come every time. Like QuickBooks it is a business system, read
// whole (rules N1), it keeps nothing in Alpha's tables, and it only reads: a list by its name.
import { z } from 'zod'

const CUSTOMERS = 12_000
const INVOICES = 3_000
const CITIES = ['Harborview', 'Millbrook', 'Eastfield', 'Northgate', 'Riverside']
const WORK = ['Pipe repair', 'Boiler service', 'Drain clearing', 'Tap fitting', 'Call-out']

const pad = (n) => String(n).padStart(5, '0')

const customers = () =>
  Array.from({ length: CUSTOMERS }, (_, i) => ({
    Id: String(i + 1),
    DisplayName: `Customer ${pad(i + 1)}`,
    PrimaryEmailAddr: { Address: `customer${pad(i + 1)}@example.com` },
    BillAddr: { City: CITIES[i % CITIES.length], PostalCode: `HV${(i % 90) + 10} ${i % 9}AB` },
    Balance: (i % 7) * 12.5,
    Active: i % 13 !== 0,
  }))

// 3,000 invoices: two lines on the even ones, three on the odd, 7,500 lines in all
const invoices = () =>
  Array.from({ length: INVOICES }, (_, i) => {
    const lines = Array.from({ length: i % 2 === 0 ? 2 : 3 }, (_, j) => ({
      LineNum: j + 1,
      Description: WORK[(i + j) % WORK.length],
      Amount: 40 + ((i * 7 + j * 11) % 200),
    }))
    return {
      Id: String(i + 1),
      DocNumber: `INV-${pad(i + 1)}`,
      TxnDate: `2026-${String((i % 11) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
      CustomerRef: {
        value: String((i % CUSTOMERS) + 1),
        name: `Customer ${pad((i % CUSTOMERS) + 1)}`,
      },
      TotalAmt: lines.reduce((s, l) => s + l.Amount, 0),
      Line: lines,
    }
  })

export const connector = {
  manifest: {
    name: 'ledger',
    title: 'Ledger',
    auth: 'path', // nothing to sign in to: connected by its company's name alone
    account: { label: 'Company' },
    pace: { perMinute: 600 },
    business: true,
  },
  guide: '# Ledger\n\nA made-up firm’s books, read only: its lists by name (Customer, Invoice).',
  module: 'Ledger',
  tables: [],
  tools: {
    list: {
      description:
        'One of the books’ lists, whole: Customer (every customer) or Invoice (every invoice, each with its lines). Every page is read.',
      input: { name: z.enum(['Customer', 'Invoice']) },
      effect: 'read',
      words: (i) => `Read ${i.name === 'Invoice' ? 'the invoices' : 'the customers'} from Ledger`,
      run: async (_c, { name }) => (name === 'Invoice' ? invoices() : customers()),
    },
  },
}
