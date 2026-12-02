# Journey a-change-built-on-a-module: 2026-12-02 12:13

Change this module on a module that is there: a short brief of the change, built on it, its checks passing, Ready

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 119 s, $0.87.


## 1. Installed the kit journeys/fixtures/kits/invoices, its automations on

Took 0.1 s.


## 2. The scheduler's tick: nothing was due

Took 0.3 s.

- pass: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; 0 failing)

## 3. Sent “Also warn me when a supplier's invoice is 20% above their last one.”; “The brief for Invoices”: Build it; “Add to Invoices' Terms, under “Terms”: “Warn me when a supplier's invoice is 20% above th…”: Keep; stopped at “Invoices is ready”, left waiting. The builder said: The 20% line is now in the Invoices Setup, and it reads as a 20% rise as intended. All four build steps are done. The only thing left is to press Turn it on on the Ready card. That checks your current invoices once straight away. After that it checks whenever an invoice is added or changed, or when you change the 20% line. Any invoice 20% or more above that supplier's last one gets a warning and shows in the Price jumps list.

Took 114.2 s.

- pass: a brief answered with Build it; a Ready card answered with Turn it on; the build made 0 module(s) (saw “The brief for Invoices” || “Invoices is ready” || none)
- pass: Invoices keeps its check(s), 0 failing (saw 2: big-invoices-need-approval.yaml, price-jumps-warn.yaml; 0 failing)
- pass: errors: 0 (saw 0)

## 4. “Invoices is ready”: Turn it on; answered 1 card(s). The builder said: The invoice checks are on, but there was nothing to check yet: Invoices has no invoices in it, so the first run found nothing to warn about or approve. From now on it checks every time an invoice is added or changed. An invoice 20% or more above that supplier's last one gets a warning and shows in the Price jumps list. Invoices over 5,000 are still marked for your approval. Put a date on each invoice when you add it, so the check knows which one was the supplier's last.

Took 4.2 s.

- pass: Invoices keeps its check(s), 0 failing (saw 2: big-invoices-need-approval.yaml, price-jumps-warn.yaml; 0 failing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 139 lines.

## The world after

Invoices: Supplier (text), Amount (money), Approval (choice), Date (date), Warning (text)


Terms: Line (text), Term (choice), Value (number)

- line "Warn me when a supplier's invoice is 20% above their last one" [looked_up], term "Rise over last invoice" [looked_up], value 20 [looked_up]
