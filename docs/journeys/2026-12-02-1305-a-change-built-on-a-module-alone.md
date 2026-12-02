# Journey a-change-built-on-a-module: 2026-12-02 13:05

Change this module on a module that is there: a short brief of the change, built on it, its checks passing, Ready

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 129 s, $0.95.


## 1. Installed the kit journeys/fixtures/kits/invoices, its automations on

Took 0.0 s.


## 2. The scheduler's tick: nothing was due

Took 0.2 s.

- pass: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; 0 failing)

## 3. Sent “Also warn me when a supplier's invoice is 20% above their last one.”; “The brief for Invoices”: Build it; “Add to Invoices' Terms, under “Terms”: “Warn me when a supplier's invoice is 20% above th…”: Keep; stopped at “Invoices is ready”, left waiting. The builder said: The 20% setting is saved, so the price-jump warning is ready. It will start checking once you press **Turn it on** on the Invoices card. From then on, an invoice that is 20% or more above the same supplier's last one gets a warning and is marked as needing your approval. Warned invoices also go into the **Price jumps** list under Invoices.

Took 125.6 s.

- pass: a brief answered with Build it; a Ready card answered with Turn it on; the build made 0 module(s) (saw “The brief for Invoices” || “Invoices is ready” || none)
- pass: Invoices keeps its check(s), 0 failing (saw 2: big-invoices-need-approval.yaml, price-jump-warns.yaml; 0 failing)
- pass: errors: 0 (saw 0)

## 4. “Invoices is ready”: Turn it on; answered 1 card(s). The builder said: The invoice checks are now on and ran once just now. They found nothing to flag because you have no invoices yet. From now on they run every time an invoice is added or changed. An invoice over 5,000, or one 20% or more above that supplier's last invoice, will be marked as needing your approval. Price jumps also get a warning on the invoice and show up in the **Price jumps** list.

Took 2.7 s.

- pass: Invoices keeps its check(s), 0 failing (saw 2: big-invoices-need-approval.yaml, price-jump-warns.yaml; 0 failing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 145 lines.

## The world after

Invoices: Supplier (text), Amount (money), Approval (choice), Invoice date (date), Warning (text)


Terms: Line (text), Term (choice), Value (number)

- line "Warn me when a supplier's invoice is 20% above their last one" [looked_up], term "Price jump" [looked_up], value 20 [looked_up]
