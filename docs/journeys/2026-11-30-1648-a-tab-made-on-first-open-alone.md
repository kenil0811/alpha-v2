# Journey a-tab-made-on-first-open: 2026-11-30 16:48

A client's Report is made the first time it is opened, and kept with its as-of time

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 15 s, $0.10.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.2 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (9.7 s): I added Harbor Dental as a client in Ledger. I also added its October 2026 month, linked to it, with $48,200 coming in and $31,900 going out. That leaves $16,300 for the month.

One thing is still blank: whether you keep Harbor Dental's books. You didn't say, so I didn't fill it in. Should I mark it as kept?

Steps: Looked through the tables; Looked through the tables; Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 120379 (cache read 113750), out 735; $0.09.

- pass: rows in Months: 1 (saw 1)

## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 5.4 s.

- pass: Harbor Dental's report tab: state "made", values {"revenue":48200,"costs":31900}, as_of true (saw made, as of 2026-11-30T16:48:51.845Z)
- pass: spent by module Ledger (saw 2891 tokens, $0.0077)

## 4. Opened Harbor Dental's Report tab for October 2026: made

Took 0.0 s.

- pass: Harbor Dental's report tab: state "made", versions 0 (saw made, as of 2026-11-30T16:48:51.845Z)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 26 lines.

## The world after

Clients: Client (text), Books (choice)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":48200,"currency":"USD"} [stated], costs {"amount":31900,"currency":"USD"} [stated], client "r_0y34e2cta0" [stated]
