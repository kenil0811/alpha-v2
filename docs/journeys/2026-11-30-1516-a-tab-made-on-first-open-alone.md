# Journey a-tab-made-on-first-open: 2026-11-30 15:16

A client's Report is made the first time it is opened, and kept with its as-of time

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 12 s, $0.10.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.0 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (7.4 s): I've added Harbor Dental as a client. I also logged its October 2026 month: it took in $48,200 and spent $31,900, so it was $16,300 ahead for the month. The two money figures are as you gave them, and I worked out the $16,300 from them.

I left one thing blank on the client: whether the firm keeps Harbor Dental's books. Tell me if you do and I'll fill it in.

Steps: Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 95660 (cache read 88865), out 559; $0.08.

- pass: rows in Months: 1 (saw 1)

## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 4.6 s.

- pass: Harbor Dental's report tab: state "made", values {"revenue":48200,"costs":31900}, as_of true (saw made, as of 2026-11-30T15:16:47.589Z)
- pass: spent by module Ledger (saw 3077 tokens, $0.0157)

## 4. Opened Harbor Dental's Report tab for October 2026: made

Took 0.0 s.

- pass: Harbor Dental's report tab: state "made", versions 0 (saw made, as of 2026-11-30T15:16:47.589Z)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after

Clients: Client (text), Books (choice)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":48200,"currency":"USD"} [stated], costs {"amount":31900,"currency":"USD"} [stated], client "r_c6c91vhs53" [stated]
