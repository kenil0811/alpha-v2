# Journey a-tab-says-what-it-lost: 2026-11-30 23:13

A kit update that takes away what a tab relies on: the tab says what, and Home has a card

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 11 s, $0.09.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.1 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (6.3 s): I've added Harbor Dental as a client. Its October 2026 month is in, with $48,200 taken in and $31,900 spent, both as you gave them.

I left "Books" (whether the firm keeps their books) blank because you didn't say. Tell me if it should be marked as kept.

Steps: Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 95938 (cache read 89561), out 516; $0.08.


## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 4.1 s.


## 4. Updated to the kit journeys/fixtures/kits/ledger-tabs-2, its automations paused

Took 0.0 s.

- pass: Harbor Dental's report tab: says "Needs Revenue", values {"revenue":48200} (saw made, as of 2026-11-30T23:13:54.772Z)
- pass: cards waiting: 1 (saw 1)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 25 lines.

## The world after

Clients: Client (text), Books (choice), Notes (text)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Costs (money), Client (relation)

- month "October 2026" [stated], costs {"amount":31900,"currency":"USD"} [stated], client "r_xhehy2jgr9" [stated]
