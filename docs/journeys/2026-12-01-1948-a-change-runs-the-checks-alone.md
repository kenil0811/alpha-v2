# Journey a-change-runs-the-checks: 2026-12-01 19:48

A change to a module runs its checks again, and the reply says first what broke

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 22 s, $0.18.


## 1. Installed the kit journeys/fixtures/kits/invoices, its automations on

Took 0.0 s.

- pass: Invoices keeps 1 check(s) (saw 1: big-invoices-need-approval.yaml; never run)
- waits on builder step 4: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; never run)

## 2. Said “In Invoices, rename the Amount field to Total.”

Reply (21.6 s): I've renamed Amount to Total in Invoices. The table now has Supplier, Total and Approval.

The "Flag big invoices" automation was still looking for Amount, so I changed it to use Total. If I hadn't, it would have stopped seeing invoice totals and marked every invoice as fine, even ones over 5,000. I also updated its test, which uses two sample invoices (one for 6,200 and one for 900), to the new name.

I ran the automation once afterwards and it finished without errors. The table has no invoices yet, so that run hasn't confirmed the over-5,000 flagging; the test hasn't been run.

Steps: Looked through files; Renamed Amount to Total; Looked through files; Read module.yaml; Read run.js; Read big-invoices-need-approval.yaml; Worked on it; Edited run.js; Edited big-invoices-need-approval.yaml; Looked for the right connection; Ran Flag big invoices to try it.

Spent so far: claude-haiku-5-5: in 1181 (cache read 0), out 21; claude-opus-5-5: in 213623 (cache read 201694), out 2007; $0.18.

- waits on builder step 4: the reply matches /(check|test)\w*\b.{0,160}\b(fail|broke|no longer)/ (saw I've renamed Amount to Total in Invoices. The table now has Supplier, Total and Approval.

The "Flag big invoices" automation was still looking for Amount, so I)
- waits on builder step 4: Invoices keeps its check(s), one found failing after a change (saw 1: big-invoices-need-approval.yaml; never run)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 36 lines.

## The world after

Invoices: Supplier (text), Total (money), Approval (choice)
