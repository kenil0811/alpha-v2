# Journey a-tab-and-a-rule-in-a-module-made-here: 2026-12-01 23:00

Asked in a chat, a module made here gets a tab on each supplier and a rule written as text

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 98 s, $0.73.


## 1. Said “Keep my suppliers and the invoices each one sends in a new module called Supplies. Pipe Supply Co sent invoice 101 for £6,200 on 3 November 2026 and invoice 107 for £900 on 20 November, both unpaid. Valve World sent invoice 88 for £1,450 on 12 November, and it is paid.”

Reply (25.0 s): The new Supplies module now holds your two suppliers and their three invoices, entered as you gave them:

| Supplier | Invoice | Amount | Date | Status |
|---|---|---|---|---|
| Pipe Supply Co | 101 | £6,200 | 3 Nov 2026 | Unpaid |
| Pipe Supply Co | 107 | £900 | 20 Nov 2026 | Unpaid |
| Valve World | 88 | £1,450 | 12 Nov 2026 | Paid |

Each invoice is filed under the supplier that sent it. I added an **Unpaid total** column to each supplier, worked out from its unpaid invoices. You owe Pipe Supply Co £7,100 and Valve World nothing.

I also gave each supplier empty fields for a contact email, a phone number and what they supply, plus free notes. Send me those details whenever you want them added.

Steps: Made the table Suppliers; Made the table Suppliers; Made the table Invoices; Added 2 rows to Suppliers; Added 3 rows to Invoices; Added Unpaid total to Suppliers; Added Unpaid total to Suppliers; Looked through the tables; Looked through the tables.

Spent so far: claude-haiku-5-5: in 1276 (cache read 0), out 21; claude-opus-5-5: in 245299 (cache read 236346), out 2569; $0.17.

- pass: errors: 0 (saw 0)

## 2. Said “In Supplies, add a tab Open invoices on each supplier, listing that supplier's invoices that are not paid yet.”

Reply (17.5 s): Every supplier in Supplies now has an **Open invoices** tab listing its invoices that aren't paid yet. I opened the tab on both suppliers to check it:

- **Pipe Supply Co:** invoices 101 (£6,200, 3 Nov) and 107 (£900, 20 Nov), with a count of 2 and £7,100 still to pay at the top.
- **Valve World:** a short note that every invoice from this supplier is paid.

The tab reads your invoices each time it opens. When you mark an invoice as paid, it drops off the list. You can click any amount, date or status in the tab to open that invoice, and double-click to edit it there.

Steps: Worked on it; Looked for the right connection; Worked on it; Kept the page open-invoices.html in Supplies; Worked on it; Looked for the right connection; Looked at a page; Looked at a page.

Spent so far: claude-haiku-5-5: in 1276 (cache read 0), out 21; claude-opus-5-5: in 508842 (cache read 485615), out 4459; $0.37.

- pass: errors: 0 (saw 0)
- pass: at least 1 tab(s) on Supplies's list (saw Open invoices)

## 3. Said “In Supplies, invoices over £5,000 need my approval.”

Reply (49.9 s): Your rule isn't in force yet. It's waiting on a card for you to press Keep. I read "invoices over £5,000" as "the amount is £5,000 or more", so an invoice of exactly £5,000 would also need your approval. If you mean strictly over £5,000, change the wording on the card before you keep it.

So the rule actually does something, I set up three things in Supplies:

- **Approval column on invoices:** each invoice is marked *Needs approval* or *Not needed*. When you've decided, you set it to *Approved* or *Rejected* yourself, and your choice stays.
- **Rules on the Supplies Setup page:** your approval rules are listed there in your own words, which you can change. Each one shows which invoices it caught last time.
- **Automatic check:** every time an invoice is added or changed, or you edit a rule, all invoices are checked again. I tried it on made-up invoices and it marked the £7,000 one and left the £300 one alone. Your real invoices weren't touched.

Once you keep the rule, Pipe Supply Co's invoice 101 (£6,200) will be the only one marked *Needs approval*.

Steps: Worked on it; Made the table Approval rules; Worked on it; Worked on it; Worked on it; Worked on it; Added Approval to Invoices; Kept run.js in Supplies; Looked for the right connection; Ran check-approval to try it; Kept the automation check-approval in Supplies.

Spent so far: claude-haiku-5-5: in 1276 (cache read 0), out 21; claude-opus-5-5: in 1072026 (cache read 1034295), out 9210; $0.69.

- pass: errors: 0 (saw 0)
- pass: a question card waiting (saw Add to Supplies' Approval rules, under “Needs my approval”: “Invoices over £5,000”? | Alpha reads it as: Amount, at least £5,000.)

## 4. Answered “Add to Supplies' Approval rules, under “Needs my approval”: “Invoices over £5,000”?” with Keep

Reply (5.5 s): Your rule "Invoices over £5,000" is now saved under "Needs my approval" in the Supplies rules. It's read as "amount £5,000 or more".

The approval check hasn't run on your invoices yet, so none of them is marked so far. It should start by itself because the rules just changed, and it will run again whenever an invoice is added or changed. When it does, Pipe Supply Co's invoice 101 (£6,200) will show *Needs approval*, and the other two will show *Not needed*. If you'd like it done straight away, tell me to run the check now.

Steps: Looked through the tables; Looked through the tables.

Spent so far: claude-haiku-5-5: in 1276 (cache read 0), out 21; claude-opus-5-5: in 1188967 (cache read 1149957), out 9651; $0.73.

- pass: a line of a table written as text matching /5,?000/, read into a check (saw Invoices over £5,000 (read: Amount At least £5,000))
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 91 lines.

## The world after

Suppliers: Name (text), Contact email (email), Phone (phone), What they supply (text), Notes (notes), Unpaid total (summary)

- name "Pipe Supply Co" [stated], unpaid_total {"amount":7100,"currency":"GBP"} [computed]
- name "Valve World" [stated], unpaid_total {"amount":0,"currency":"GBP"} [computed]

Invoices: Number (text), Supplier (relation), Amount (money), Date (date), Status (choice), Approval (choice)

- number "101" [stated], supplier "r_rkawfywrmn" [stated], amount {"amount":6200,"currency":"GBP"} [stated], date "2026-11-03" [stated], status "Unpaid" [stated]
- number "107" [stated], supplier "r_rkawfywrmn" [stated], amount {"amount":900,"currency":"GBP"} [stated], date "2026-11-20" [stated], status "Unpaid" [stated]
- number "88" [stated], supplier "r_95pwmjyzh3" [stated], amount {"amount":1450,"currency":"GBP"} [stated], date "2026-11-12" [stated], status "Paid" [stated]

Approval rules: Rule (text), Field (text), Test (choice), Value (text), Found (text)

- rule "Invoices over £5,000" [looked_up], field "Amount" [looked_up], test "At least" [looked_up], value "£5,000" [looked_up]
