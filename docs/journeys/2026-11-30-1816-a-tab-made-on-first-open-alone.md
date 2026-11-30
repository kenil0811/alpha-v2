# Journey a-tab-made-on-first-open: 2026-11-30 18:16

A client's Report is made the first time it is opened, and kept with its as-of time

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 11 s, $0.23.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.1 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (7.0 s): I've added Harbor Dental as a client, with an October 2026 month showing $48,200 coming in and $31,900 going out. That leaves $16,300.

I left the "Books" field (whether you keep their books) blank because you didn't say. Tell me which it is and I'll fill it in.

Steps: Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 95810 (cache read 71486), out 551; $0.22.

- pass: rows in Months: 1 (saw 1)

## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 3.6 s.

- pass: Harbor Dental's report tab: state "made", values {"revenue":48200,"costs":31900}, as_of true (saw made, as of 2026-11-30T18:16:21.076Z)
- pass: spent by module Ledger (saw 2851 tokens, $0.0149)

## 4. Opened Harbor Dental's Report tab for October 2026: made

Took 0.0 s.

- pass: Harbor Dental's report tab: state "made", versions 0 (saw made, as of 2026-11-30T18:16:21.076Z)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after

Clients: Client (text), Books (choice), Notes (text)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":48200,"currency":"USD"} [stated], costs {"amount":31900,"currency":"USD"} [stated], client "r_kmatrqcn5h" [stated]
