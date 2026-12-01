# Journey a-tab-made-each-morning: 2026-12-01 21:16

An automation makes every client's Overview in the morning, skipping those that did not change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 25 s, $0.15.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations on

Took 0.0 s.


## 2. Said “Add three clients: Harbor Dental, Ridgeway Physio and Lakeside Vets. Each took in $40,000 in October 2026 and spent $30,000.
”

Reply (10.7 s): I've added Harbor Dental, Ridgeway Physio and Lakeside Vets as clients in Ledger. Each one has an October 2026 month showing $40,000 taken in and $30,000 spent. All the figures are as you gave them.

I left "Books" blank on all three because you didn't say whether the firm keeps their books. Tell me if it does and I'll fill that in.

Steps: Looked through the tables; Looked through the tables; Ran: Look at the Ledger module's next-month script; Added 3 rows to Clients; Added 3 rows to Months.

Spent so far: claude-haiku-5-5: in 1220 (cache read 0), out 37; claude-opus-5-5: in 132035 (cache read 123995), out 1047; $0.11.


## 3. The scheduler's tick: Make the overview finished.; Make the overview finished.; Make the overview finished.; Make the overview: made 3 of 3 Overview tabs.

Took 9.1 s.

- pass: Harbor Dental's overview tab: state "made" (saw made, as of 2026-12-01T21:16:33.871Z)
- pass: Lakeside Vets's overview tab: state "made" (saw made, as of 2026-12-01T21:16:39.986Z)
- pass: spent by automation Make the overview (saw 8771 tokens, $0.0190)

## 4. Said “Ridgeway Physio's October revenue was $41,500, not $40,000.”

Reply (2.4 s): I've changed Ridgeway Physio's October 2026 revenue to $41,500, as you said. Its spending is still $30,000.

Steps: Changed a row in Months.

Spent so far: claude-haiku-5-5: in 4940 (cache read 0), out 467; claude-opus-5-5: in 191695 (cache read 182113), out 1713; $0.15.


## 5. The scheduler's tick: Make the overview finished.; Make the overview: made 1 of 3 Overview tabs; 2 had not changed.

Took 2.8 s.

- pass: told /made 1 of 3/ (saw Make the overview: Made 3 of 3 Overview tabs. | Make the overview: Made 1 of 3 Overview tabs; 2 had not changed.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 42 lines.

## The world after

Clients: Client (text), Books (choice), Notes (text)

- client "Harbor Dental" [stated], books "Kept" [computed]
- client "Ridgeway Physio" [stated], books "Kept" [computed]
- client "Lakeside Vets" [stated], books "Kept" [computed]

Months: Month (text), Revenue (money), Costs (money), Client (relation)

- month "October 2026" [stated], revenue {"amount":40000,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_b243sj9m36" [stated]
- month "October 2026" [stated], revenue {"amount":41500,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_ndkf3yhd6t" [stated]
- month "October 2026" [stated], revenue {"amount":40000,"currency":"USD"} [stated], costs {"amount":30000,"currency":"USD"} [stated], client "r_0y0v687q2c" [stated]
