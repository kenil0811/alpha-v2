# Journey jobs-and-billing-by-chat: 2026-12-01 23:10

Two modules made in a chat hold together: a tab on another's rows for a chosen month, rules as text, documents and a test

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Failed** in 236 s, $1.57.


## 1. Said “Keep my customers and the jobs we do for them in a new module called Jobs. Calder Vets: a boiler service on 6 October 2026, 3 hours, £120 of parts, charged £420; a leak repair on 18 November, 2 hours, £35 of parts, charged £210. Orchard Lane Deli: a new sink on 14 October, 5 hours, £640 of parts, charged £1,380; a refit of the kitchen pipework on 9 November, 22 hours, £1,900 of parts, charged £4,650. Moss and Pike Joinery: a radiator swap on 21 October, 4 hours, £310 of parts, charged £720; a blocked drain on 27 November, 1 hour, no parts, charged £95.”

Reply (22.1 s): Your new Jobs module now holds your 3 customers and all 6 jobs, entered exactly as you gave them.

| Customer | Job | Date | Hours | Parts | Charged |
|---|---|---|---|---|---|
| Calder Vets | Boiler service | 6 Oct 2026 | 3 | £120 | £420 |
| Calder Vets | Leak repair | 18 Nov 2026 | 2 | £35 | £210 |
| Orchard Lane Deli | New sink | 14 Oct 2026 | 5 | £640 | £1,380 |
| Orchard Lane Deli | Kitchen pipework refit | 9 Nov 2026 | 22 | £1,900 | £4,650 |
| Moss and Pike Joinery | Radiator swap | 21 Oct 2026 | 4 | £310 | £720 |
| Moss and Pike Joinery | Blocked drain | 27 Nov 2026 | 1 | £0 | £95 |

- **Customers:** Besides each name, I added empty spaces for a contact person, email, phone and address, ready for when you have them.
- **Jobs:** Each job is linked to its customer. I assumed the November jobs were in 2026, the same year as the October ones.

Steps: Made the table Customers; Made the table Customers; Made the table Jobs; Added 3 rows to Customers; Looked through the tables; Added 6 rows to Jobs.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 160654 (cache read 151974), out 2628; $0.15.

- pass: errors: 0 (saw 0)
- pass: rows: 9 (saw 9)

## 2. Said “Keep the invoices we send in a separate module called Billing, one invoice for each of those jobs, for what we charged. Invoices 1001 to 1006 went out the day after each job, in the order I gave the jobs, each due 30 days after it was sent. Calder Vets paid both, Orchard Lane Deli paid for the sink only, and Moss and Pike has paid nothing yet.”

Reply (21.9 s): Your new Billing module now holds invoices 1001 to 1006, one for each job and for what you charged. Each is linked to its job and customer. I worked out the sent and due dates from your rule: sent the day after the job, due 30 days after sending.

| Invoice | Customer | Job | Amount | Sent | Due | Status |
|---|---|---|---|---|---|---|
| 1001 | Calder Vets | Boiler service | £420 | 7 Oct | 6 Nov | Paid |
| 1002 | Calder Vets | Leak repair | £210 | 19 Nov | 19 Dec | Paid |
| 1003 | Orchard Lane Deli | New sink | £1,380 | 15 Oct | 14 Nov | Paid |
| 1004 | Orchard Lane Deli | Kitchen pipework refit | £4,650 | 10 Nov | 10 Dec | Unpaid |
| 1005 | Moss and Pike Joinery | Radiator swap | £720 | 22 Oct | 21 Nov | **Unpaid, overdue** |
| 1006 | Moss and Pike Joinery | Blocked drain | £95 | 28 Nov | 28 Dec | Unpaid |

- **Owed:** £5,465 in total across the three unpaid invoices.
- **Overdue:** Invoice 1005 from Moss and Pike (£720) was due on 21 November and is now 10 days late. Orchard Lane Deli's £4,650 is due on 10 December.
- **Payment dates:** I left the date each invoice was paid blank because you didn't give them. Tell me the dates if you have them and I'll add them.

Steps: Made the table Invoices; Added 6 rows to Invoices.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 252696 (cache read 240531), out 5482; $0.26.

- pass: errors: 0 (saw 0)
- pass: rows: 15 (saw 15)

## 3. Said “On each customer in Jobs, add a Statement tab for a month I pick: that month's jobs with what the parts cost us and what we charged, and which of the customer's invoices are still unpaid.”

Reply (65.3 s): Each customer in Jobs now has a Statement tab. Pick a month and it shows that month's jobs, with the hours, the parts cost and what you charged, plus totals. Underneath it lists all of the customer's invoices still unpaid today, not only that month's, with sent date, due date and amount. Clicking any figure opens the job or invoice it came from.

I tested it on made-up jobs and invoices, and it picked the right month's jobs and the unpaid invoices correctly. I haven't seen a finished statement for one of your real customers yet. A statement is only made once a month is picked on the tab, and the preview stopped at the "pick a month" screen. So the first time you open one, please check it looks right.

- **Example:** Orchard Lane Deli for November 2026 should show the kitchen pipework refit (22 hours, £1,900 parts, £4,650 charged). Under unpaid it should show invoice 1004 for £4,650, due 10 December.
- **Months to pick from:** a fixed list running from January 2026 to December 2027. It opens on December 2026, so you'll usually need to pick the month you want. It won't extend past 2027 by itself.
- **Invoice status:** the unpaid list follows the Paid/Unpaid status on each invoice in Billing. Marking an invoice paid there takes it off the next statement you make.

Steps: Worked on it; Worked on it; Worked on it; Worked on it; Looked for the right connection; Changed the shape of ; Kept run.js in Jobs; Worked on it; Kept the page statement.html in Jobs; Worked on it; Ran statement to try it; Looked at a page; Kept run.js in Jobs; Worked on it; Looked at a page; Ran statement to try it; Worked on it.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 907088 (cache read 867956), out 13084; $0.75.

- pass: errors: 0 (saw 0)
- pass: rows: 15 (saw 15)
- pass: SELECT id FROM journal WHERE kind = 'removed' gives 0 (saw [])
- pass: any module: {"tab":{"title":"Statement","maker":true,"choosers":true}} (saw tabs Statement (made) (chosen))

## 4. Opened Orchard Lane Deli's Statement tab: made

Took 0.5 s.

- pass: Orchard Lane Deli's Statement tab: state "made" (saw made, as of 2026-12-01T23:12:44.062Z)

## 5. Said “In Billing, an invoice more than 30 days past due should be marked for a reminder.”

Reply (63.2 s): Reminder marking is set up, but nothing will be marked until you keep the two rule lines on the cards I've sent you.

1. **"It is more than 30 days past due"**: I read it as 31 days or more.
2. **"It is still unpaid"**: so a paid invoice is never marked.

Once both are kept, Billing checks every invoice each morning at 7:00 and whenever an invoice changes. A new "Days past due" column shows how late each unpaid invoice is. A "Reminder" column says "Send reminder" on any invoice that meets both lines, and clears it once the invoice is paid. It only marks the invoice and doesn't send anything to the customer. I tested it on made-up invoices and it marked only the one that was unpaid and over 30 days late.

**Right now nothing qualifies.** The latest invoice is 1005 from Moss and Pike (£720), 10 days past due. If it's still unpaid, it will be marked on 22 December. Orchard Lane Deli's 1004 would be marked from 10 January, and Moss and Pike's 1006 from 28 January.

You can change either line in your own words later. They're under Rules on Billing's Setup page.

Steps: Worked on it; Worked on it; Added Days past due, Reminder to Invoices; Made the table Reminder rules; Worked on it; Kept run.js in Billing; Ran reminders to try it; Ran: List module folders; Read run.js; Edited run.js; Edited run.js; Kept run.js in Billing; Ran reminders to try it; Kept the automation reminders in Billing; Worked on it; Worked on it.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 1790158 (cache read 1737202), out 19398; $1.16.

- pass: errors: 0 (saw 0)
- pass: a question card waiting (saw Add to Billing's Reminder rules, under “Mark an invoice for a reminder when”: “It is more than 30 days past due”? | Alpha reads it as: Days past due, at least 31.; Add to Billing's Reminder rules, under “Mark an invoice for a reminder when”: “It is still unpaid”? | Alpha reads it as: Status, is one of Unpaid.)

## 6. Answered “Add to Billing's Reminder rules, under “Mark an invoice for a reminder when”: “It is more than 30 days past due”?” with Keep

Reply (2.7 s): I've added "It is more than 30 days past due" to Billing's reminder rules. Once an unpaid invoice passes 30 days late, it gets marked "Send reminder". Today none has, so nothing is marked yet.

The second card, "It is still unpaid", is still waiting for you. Even without it, a paid invoice won't be marked, because days past due only count while an invoice is unpaid. Keeping it makes that rule visible on Billing's Setup page.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 1863733 (cache read 1810076), out 19603; $1.18.

- pass: a line of a table written as text matching /30 days/, read into a check (saw It is more than 30 days past due (read: Days past due At least 31))

## 7. Said “In Billing, any invoice over £2,000 needs my approval before it is sent.”

Reply (39.7 s): Billing is set up to flag invoices over £2,000 for your approval, but it won't flag any until you keep the new rule on the card I've sent you.

**Check the card first.** The rule reads as "at least £2,000", so an invoice of exactly £2,000 would also need your approval. If you want only amounts strictly over £2,000, tell me and I'll set it to £2,000.01.

Once kept, here's how it works:
- **Marking:** whenever an invoice is added or changed, any invoice over £2,000 that hasn't been sent yet is marked "Needs approval" in a new Approval column.
- **Approving:** you change the mark to "Approved" yourself, and Alpha never changes it after that.
- **Sending:** nothing is ever sent by Alpha. The mark is a reminder for you to approve before an invoice goes out.

**Invoices already sent aren't marked.** That includes invoice 1004 for Orchard Lane Deli (£4,650), which went out on 10 November. So none of your current invoices gets marked. Only new ones over the limit that haven't been sent will be.

I tested it on made-up invoices. Only the unsent one over £2,000 was marked. One already sent and one you'd approved were left alone.

The card for "It is still unpaid" in the reminder rules is also still waiting for you.

Steps: Added Approval to Invoices; Made the table Approval rules; Worked on it; Kept run.js in Billing; Ran approvals to try it; Kept the automation approvals in Billing; Worked on it.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 2246492 (cache read 2187919), out 23649; $1.38.

- pass: errors: 0 (saw 0)
- pass: a question card waiting (saw Add to Billing's Reminder rules, under “Mark an invoice for a reminder when”: “It is still unpaid”? | Alpha reads it as: Status, is one of Unpaid.; Add to Billing's Approval rules, under “An invoice needs my approval before it is sent when”: “Its amount is over £2,000”? | Alpha reads it as: Amount, at least £2,000.)

## 8. Answered “Add to Billing's Reminder rules, under “Mark an invoice for a reminder when”: “It is still unpaid”?” with Keep

Reply (1.7 s): I've added "It is still unpaid" to Billing's reminder rules. An invoice is now marked for a reminder only when it is unpaid and more than 30 days past due. None meets that today. The first would be Moss and Pike's invoice 1005 on 22 December, if it's still unpaid then.

The card for the £2,000 approval rule is still waiting for you.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 2325751 (cache read 2266398), out 23768; $1.40.

- **FAIL**: a line of a table written as text matching /2,?000/, read into a check (saw It is more than 30 days past due (read: Days past due At least 31) | It is still unpaid (read: Status Is one of Unpaid))
- pass: Billing: {"module":"Billing","text_tables":1,"clean":true} (saw written as text: Reminder rules, Approval rules; check: nothing wrong)

## 9. Said “Each invoice in Billing takes the signed job sheet and the invoice PDF as documents.”

Reply (5.2 s): Each invoice in Billing now takes two kinds of document: the signed job sheet and the invoice PDF. To attach one, drop the file in here and tell me which invoice it belongs to, or put it on the invoice yourself.

The card for the £2,000 approval rule is still waiting for you.

Steps: Worked on it; Worked on it.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 2565611 (cache read 2505322), out 24261; $1.47.

- pass: errors: 0 (saw 0)
- pass: Billing: {"module":"Billing","documents":{"table":"Invoice","kinds":["job sheet","pdf"]}} (saw Invoices takes Signed job sheet, Invoice PDF)

## 10. Said “Keep a test for the reminder rule in Billing, on made-up invoices, and run it.”

Reply (13.0 s): I've kept a reminder-rule test in Billing and run it, and it passed.

It uses three made-up invoices:
- **Unpaid and years overdue:** marked "Send reminder", as expected.
- **Paid, with the same old due date:** not marked.
- **Unpaid but not due until 2099:** not marked.

It then marks the overdue invoice as paid and runs the check again. Nothing is marked for a reminder after that, so paying an invoice clears its reminder.

The due dates are years in the past or future, so the test gives the same result whatever day it runs. It never touches your real invoices.

The card for the £2,000 approval rule is still waiting for you.

Steps: Worked on it; Kept reminder-rule.yaml in Billing; Worked on it.

Spent so far: claude-haiku-5-5: in 1407 (cache read 0), out 20; claude-opus-5-5: in 2811886 (cache read 2748327), out 25633; $1.57.

- pass: errors: 0 (saw 0)
- pass: Billing: {"module":"Billing","clean":true,"tests":{"at_least":1,"pass":true}} (saw check: nothing wrong; tests reminder-rule pass)
- pass: SELECT id FROM journal WHERE kind = 'removed' gives 0 (saw [])

The journal verifies, rows included: 175 lines.

## The world after

Customers: Name (text), Contact (text), Email (email), Phone (phone), Address (text), Notes (notes)

- name "Calder Vets" [stated]
- name "Orchard Lane Deli" [stated]
- name "Moss and Pike Joinery" [stated]

Jobs: Job (text), Customer (relation), Date (date), Hours (number), Parts (money), Charged (money), Notes (notes)

- job "Boiler service" [stated], customer "r_sv03xh841x" [stated], date "2026-10-06" [stated], hours 3 [stated], parts {"amount":120,"currency":"GBP"} [stated], charged {"amount":420,"currency":"GBP"} [stated]
- job "Leak repair" [stated], customer "r_sv03xh841x" [stated], date "2026-11-18" [stated], hours 2 [stated], parts {"amount":35,"currency":"GBP"} [stated], charged {"amount":210,"currency":"GBP"} [stated]
- job "New sink" [stated], customer "r_tp205s5qmr" [stated], date "2026-10-14" [stated], hours 5 [stated], parts {"amount":640,"currency":"GBP"} [stated], charged {"amount":1380,"currency":"GBP"} [stated]
- job "Kitchen pipework refit" [stated], customer "r_tp205s5qmr" [stated], date "2026-11-09" [stated], hours 22 [stated], parts {"amount":1900,"currency":"GBP"} [stated], charged {"amount":4650,"currency":"GBP"} [stated]
- job "Radiator swap" [stated], customer "r_15kekas68t" [stated], date "2026-10-21" [stated], hours 4 [stated], parts {"amount":310,"currency":"GBP"} [stated], charged {"amount":720,"currency":"GBP"} [stated]
- job "Blocked drain" [stated], customer "r_15kekas68t" [stated], date "2026-11-27" [stated], hours 1 [stated], parts {"amount":0,"currency":"GBP"} [assumed], charged {"amount":95,"currency":"GBP"} [stated]

Invoices: Invoice (text), Job (relation), Customer (relation), Amount (money), Sent (date), Due (date), Status (choice), Paid on (date), Notes (notes), Days past due (number), Reminder (choice), Approval (choice)

- invoice "1001" [stated], job "r_rkyc3zxx4b" [stated], customer "r_sv03xh841x" [stated], amount {"amount":420,"currency":"GBP"} [assumed], sent "2026-10-07" [computed], due "2026-11-06" [computed], status "Paid" [stated]
- invoice "1002" [stated], job "r_4q9s55xbc3" [stated], customer "r_sv03xh841x" [stated], amount {"amount":210,"currency":"GBP"} [assumed], sent "2026-11-19" [computed], due "2026-12-19" [computed], status "Paid" [stated]
- invoice "1003" [stated], job "r_tmrmhtgm6r" [stated], customer "r_tp205s5qmr" [stated], amount {"amount":1380,"currency":"GBP"} [assumed], sent "2026-10-15" [computed], due "2026-11-14" [computed], status "Paid" [stated]
- invoice "1004" [stated], job "r_dk6kbw5gm4" [stated], customer "r_tp205s5qmr" [stated], amount {"amount":4650,"currency":"GBP"} [assumed], sent "2026-11-10" [computed], due "2026-12-10" [computed], status "Unpaid" [stated]
- invoice "1005" [stated], job "r_b8psh58kdg" [stated], customer "r_15kekas68t" [stated], amount {"amount":720,"currency":"GBP"} [assumed], sent "2026-10-22" [computed], due "2026-11-21" [computed], status "Unpaid" [stated]
- invoice "1006" [stated], job "r_sps3h35ps4" [stated], customer "r_15kekas68t" [stated], amount {"amount":95,"currency":"GBP"} [assumed], sent "2026-11-28" [computed], due "2026-12-28" [computed], status "Unpaid" [stated]

Reminder rules: Line (text), Field (text), Test (choice), Value (text), Found (text)

- line "It is more than 30 days past due" [looked_up], field "Days past due" [looked_up], test "At least" [looked_up], value "31" [looked_up]
- line "It is still unpaid" [looked_up], field "Status" [looked_up], test "Is one of" [looked_up], value "Unpaid" [looked_up]

Approval rules: Line (text), Field (text), Test (choice), Value (text), Found (text)
