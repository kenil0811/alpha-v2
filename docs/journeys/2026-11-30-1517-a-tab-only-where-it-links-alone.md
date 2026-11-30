# Journey a-tab-only-where-it-links: 2026-11-30 15:17

Another module's tab shows only on the rows it links to

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 7 s, $0.08.


## 1. Installed the kit journeys/fixtures/kits/ledger-tabs, its automations paused

Took 0.1 s.


## 2. Installed the kit journeys/fixtures/kits/pipeline-tabs, its automations paused

Took 0.0 s.


## 3. Said “Add three clients: Harbor Dental, Ridgeway Physio and Lakeside Vets, all with their books kept. Then add a deal called "Payroll set-up" for Harbor Dental, worth $450.
”

Reply (7.1 s): I've added all three clients: Harbor Dental, Ridgeway Physio and Lakeside Vets. Each one is marked as having its books kept. I've also added the "Payroll set-up" deal for Harbor Dental, worth $450. All of these values come straight from what you told me.

Steps: Looked through the tables; Looked through the tables; Added 3 rows to Clients; Added a row to Deals.

Spent so far: claude-haiku-5-5: in 1234 (cache read 0), out 35; claude-opus-5-5: in 96809 (cache read 90222), out 573; $0.08.

- pass: Harbor Dental's deals tab shows (saw it shows)
- pass: Ridgeway Physio's deals tab does not show (saw it does not show)

## 4. Removed Payroll set-up from Deals

Took 0.1 s.

- pass: Harbor Dental's deals tab does not show (saw it does not show)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 26 lines.

## The world after

Clients: Client (text), Books (choice)

- client "Harbor Dental" [stated], books "Kept" [stated]
- client "Ridgeway Physio" [stated], books "Kept" [stated]
- client "Lakeside Vets" [stated], books "Kept" [stated]

Months: Month (text), Revenue (money), Costs (money), Client (relation)


Deals: Deal (text), Value (money), Client (relation)
