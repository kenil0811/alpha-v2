# Journey a-tab-keeps-its-last-when-a-refresh-fails: 2026-11-30 16:18

A Refresh that fails keeps the last Report, and says why with the step that fixes it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 11 s, $0.09.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.0 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (6.7 s): I've added Harbor Dental as a client in Ledger, along with its October 2026 month: $48,200 in revenue and $31,900 in costs. That leaves $16,300 for the month. Both figures are as you gave them.

I left the field for whether the firm keeps Harbor Dental's books blank, because you didn't say. Tell me and I'll fill it in.

Steps: Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 96193 (cache read 89748), out 587; $0.08.


## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 3.6 s.

- pass: Harbor Dental's report tab: state "made" (saw made, as of 2026-11-30T16:18:14.812Z)

## 4. Removed October 2026 from Months

Took 0.0 s.


## 5. Pressed Regenerate on Harbor Dental's Report tab for October 2026: failed (Report tab did not finish: No October 2026 for Harbor Dental in Months.)

Took 0.5 s.

- pass: Harbor Dental's report tab: state "failed", says "No October 2026", values {"revenue":48200} (saw failed, as of 2026-11-30T16:18:14.812Z)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 25 lines.

## The world after

Clients: Client (text), Books (choice)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)
