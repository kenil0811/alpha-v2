# Journey a-tab-made-each-morning: 2026-11-30 18:16

An automation makes every client's Overview in the morning, skipping those that did not change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 24 s, $0.14.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations on

Took 0.1 s.


## 2. Said “Add three clients: Harbor Dental, Ridgeway Physio and Lakeside Vets. Each took in $40,000 in October 2026 and spent $30,000.
”

Reply (8.4 s): I've added Harbor Dental, Ridgeway Physio and Lakeside Vets as clients. Each one has an October 2026 month with $40,000 taken in and $30,000 spent, as you gave them.

I didn't say whether the firm keeps each client's books, since you didn't mention it. Tell me and I'll mark it.

Steps: Looked through the tables; Looked through the tables; Added 3 rows to Clients; Added 3 rows to Months.

Spent so far: claude-haiku-5-5: in 1220 (cache read 0), out 37; claude-opus-5-5: in 96343 (cache read 89155), out 804; $0.09.


## 3. The scheduler's tick: Make the overview finished.; Make the overview finished.; Make the overview finished.; Make the overview: made 3 of 3 Overview tabs.

Took 9.4 s.

- pass: Harbor Dental's overview tab: state "made" (saw made, as of 2026-11-30T18:16:35.612Z)
- pass: Lakeside Vets's overview tab: state "made" (saw made, as of 2026-11-30T18:16:41.413Z)
- pass: spent by automation Make the overview (saw 8276 tokens, $0.0258)

## 4. Said “Ridgeway Physio's October revenue was $41,500, not $40,000.”

Reply (2.5 s): I've changed Ridgeway Physio's October 2026 revenue to $41,500. Its costs are still $30,000.

Steps: Changed a row in Months.

Spent so far: claude-haiku-5-5: in 4940 (cache read 0), out 112; claude-opus-5-5: in 150538 (cache read 140848), out 1435; $0.13.


## 5. The scheduler's tick: Make the overview finished.; Make the overview: made 1 of 3 Overview tabs; 2 had not changed.

Took 3.2 s.

- pass: told /made 1 of 3/ (saw Make the overview: Made 3 of 3 Overview tabs. | Make the overview: Made 1 of 3 Overview tabs; 2 had not changed.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 39 lines.

## The world after

Clients: Client (text), Books (choice), Notes (text)

- client "Harbor Dental" [stated], books "Kept" [computed]
- client "Ridgeway Physio" [stated], books "Kept" [computed]
- client "Lakeside Vets" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":40000,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_hqgg8qy4pw" [stated]
- month "October 2026" [stated], revenue {"amount":41500,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_1tp3029m05" [stated]
- month "October 2026" [stated], revenue {"amount":40000,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_baxhjhk244" [stated]
