# Journey a-change-runs-the-checks: 2026-12-02 11:35

A change to a module runs its checks again: one made in the window that breaks a check puts a card on Home, and a change asked in a chat leaves its checks passing

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 33 s, $0.27.


## 1. Installed the kit journeys/fixtures/kits/invoices, its automations on

Took 0.0 s.

- pass: Invoices keeps 1 check(s) (saw 1: big-invoices-need-approval.yaml; never run)

## 2. The scheduler's tick: nothing was due

Took 0.3 s.

- pass: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; 0 failing)

## 3. Renamed the table Invoices to Bills, as the person does

Took 0.0 s.


## 4. The scheduler's tick: nothing was due

Took 0.0 s.

- pass: Invoices keeps its check(s), one found failing after a change (saw 1: big-invoices-need-approval.yaml; 1 failing)
- pass: a question card waiting (saw Invoices's check “big-invoices-need-approval” no longer passes | - big-invoices-need-approval: Flag big invoices names Invoices, which is no tabl)

## 5. Said “In Invoices, the Bills table is the invoices now. Mend whatever the rename broke.”

Reply (32.2 s): The rename is fixed for good now. My edits to the "Flag big invoices" automation, its script and its check are now saved into the Invoices module, so they actually take effect.

- **What changed:** all three now point at the Bills table instead of Invoices.
- **Test:** after saving, I ran the automation again on made-up rows. An invoice for 6,200 was marked "Needs approval" and one for 900 was marked "Fine". That passing run lets the automation switch back on.
- **Your data:** none of your real rows were touched.

Steps: Ran: List module files and find table references; Ran: Show the test, script, automation and notes; Ran: Point script, automation and test at Bills; Looked for the right connection; Ran Flag big invoices to try it; Answered the card on your words; Looked for the right connection; Kept run.js in Invoices; Kept big-invoices-need-approval.yaml in Invoices; Kept the automation flag-big-invoices in Invoices; Ran: Check what the module's history holds; Kept the automation flag-big-invoices in Invoices; Kept big-invoices-need-approval.yaml in Invoices; Ran Flag big invoices to try it.

Spent so far: claude-haiku-5-5: in 1194 (cache read 0), out 20; claude-opus-5-5: in 437507 (cache read 422226), out 2936; $0.27.

- pass: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; 0 failing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 54 lines.

## The world after

Bills: Supplier (text), Amount (money), Approval (choice)
