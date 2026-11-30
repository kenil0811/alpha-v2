# Journey a-tab-made-each-morning: 2026-11-30 16:49

An automation makes every client's Overview in the morning, skipping those that did not change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 26 s, $0.14.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations on

Took 0.4 s.


## 2. Said “Add three clients: Harbor Dental, Ridgeway Physio and Lakeside Vets. Each took in $40,000 in October 2026 and spent $30,000.
”

Reply (10.3 s): I've added Harbor Dental, Ridgeway Physio and Lakeside Vets as clients. Each one has an October 2026 month showing $40,000 taken in and $30,000 spent, so $10,000 left over.

I left "whether you keep their books" blank for all three because you didn't say. Tell me if you do and I'll mark it.

Steps: Looked through the tables; Looked through the tables; Looked through the tables; Added 3 rows to Clients; Added 3 rows to Months.

Spent so far: claude-haiku-5-5: in 1220 (cache read 0), out 37; claude-opus-5-5: in 120105 (cache read 113360), out 871; $0.09.


## 3. The scheduler's tick: Make the overview finished.; Make the overview finished.; Make the overview finished.; Make the overview: made 3 of 3 Overview tabs.

Took 10.1 s.

- pass: Harbor Dental's overview tab: state "made" (saw made, as of 2026-11-30T16:49:14.566Z)
- pass: Lakeside Vets's overview tab: state "made" (saw made, as of 2026-11-30T16:49:21.380Z)
- pass: spent by automation Make the overview (saw 8549 tokens, $0.0193)

## 4. Said “Ridgeway Physio's October revenue was $41,500, not $40,000.”

Reply (2.3 s): I've changed Ridgeway Physio's October revenue to $41,500. With costs still at $30,000, they kept $11,500 that month.

Steps: Changed a row in Months.

Spent so far: claude-haiku-5-5: in 4940 (cache read 0), out 333; claude-opus-5-5: in 174449 (cache read 166177), out 1563; $0.13.


## 5. The scheduler's tick: Make the overview finished.; Make the overview: made 1 of 3 Overview tabs; 2 had not changed.

Took 3.1 s.

- pass: told /made 1 of 3/ (saw Make the overview: Made 3 of 3 Overview tabs. | Make the overview: Made 1 of 3 Overview tabs; 2 had not changed.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 40 lines.

## The world after

Clients: Client (text), Books (choice)

- client "Harbor Dental" [stated], books "Kept" [computed]
- client "Ridgeway Physio" [stated], books "Kept" [computed]
- client "Lakeside Vets" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":40000,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_ppcr46h1ay" [stated]
- month "October 2026" [stated], revenue {"amount":41500,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_pt4g7we5mp" [stated]
- month "October 2026" [stated], revenue {"amount":40000,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_txcf93tg0v" [stated]
