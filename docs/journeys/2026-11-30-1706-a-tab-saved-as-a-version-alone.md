# Journey a-tab-saved-as-a-version: 2026-11-30 17:06

A Report's words edited and saved as a version, which a Regenerate leaves as it was

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 15 s, $0.10.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.1 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (7.4 s): I've added Harbor Dental as a client in Ledger. I also logged its October 2026 month: $48,200 in revenue and $31,900 in costs, which leaves $16,300. All figures are as you gave them.

I left "Books" (whether we keep their books) blank because you didn't say. Should it be set to Kept?

Steps: Looked through the tables; Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 119382 (cache read 113006), out 589; $0.09.


## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 3.6 s.


## 4. Saved as “October 2026, sent to Harbor Dental” Harbor Dental's Report tab for October 2026

Took 0.0 s.

- pass: Harbor Dental's report tab: versions 1 (saw made, as of 2026-11-30T17:06:52.428Z)

## 5. Saved as “Revenue rounded” Harbor Dental's Report tab for October 2026

Took 0.0 s.

- pass: Harbor Dental's report tab: values {"revenue":48200}, versions 2 (saw made, as of 2026-11-30T17:06:52.428Z)

## 6. Pressed Regenerate on Harbor Dental's Report tab for October 2026: made

Took 4.1 s.

- pass: Harbor Dental's report tab: state "made", values {"revenue":48200}, versions 2 (saw made, as of 2026-11-30T17:06:56.489Z)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 26 lines.

## The world after

Clients: Client (text), Books (choice)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":48200,"currency":"USD"} [stated], costs {"amount":31900,"currency":"USD"} [stated], client "r_e75mm27waa" [stated]
