# Journey a-tab-saved-as-a-version: 2026-12-01 21:16

A Report's words edited and saved as a version, which a Regenerate leaves as it was

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 14 s, $0.10.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.0 s.


## 2. Said “Add Harbor Dental as a client. Its October 2026 month took in $48,200 and spent $31,900.
”

Reply (7.3 s): I added Harbor Dental as a client. I also added its October 2026 month: $48,200 taken in and $31,900 spent, so it kept $16,300.

I left "whether the firm keeps its books" blank because you didn't say. Tell me and I'll fill it in.

Steps: Looked through the tables; Looked through the tables; Looked through the tables; Added a row to Clients; Added a row to Months.

Spent so far: claude-haiku-5-5: in 1200 (cache read 0), out 21; claude-opus-5-5: in 128907 (cache read 122420), out 573; $0.09.


## 3. Opened Harbor Dental's Report tab for October 2026: made

Took 3.5 s.


## 4. Saved as “October 2026, sent to Harbor Dental” Harbor Dental's Report tab for October 2026

Took 0.0 s.

- pass: Harbor Dental's report tab: versions 1 (saw made, as of 2026-12-01T21:16:37.638Z)

## 5. Saved as “Revenue rounded” Harbor Dental's Report tab for October 2026

Took 0.0 s.

- pass: Harbor Dental's report tab: values {"revenue":48200}, versions 2 (saw made, as of 2026-12-01T21:16:37.638Z)

## 6. Pressed Regenerate on Harbor Dental's Report tab for October 2026: made

Took 3.5 s.

- pass: Harbor Dental's report tab: state "made", values {"revenue":48200}, versions 2 (saw made, as of 2026-12-01T21:16:41.149Z)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 26 lines.

## The world after

Clients: Client (text), Books (choice), Notes (text)

- client "Harbor Dental" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":48200,"currency":"USD"} [stated], costs {"amount":31900,"currency":"USD"} [stated], client "r_krjrkftkwk" [stated]
