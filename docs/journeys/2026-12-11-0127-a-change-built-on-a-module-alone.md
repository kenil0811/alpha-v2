# Journey a-change-built-on-a-module: 2026-12-11 01:27

Change this module on a module that is there: a short brief of the change, built on it, its checks passing, Ready

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 102 s, $0.92.


## 1. Installed the kit journeys/fixtures/kits/invoices, its automations on

Took 0.0 s.


## 2. The scheduler's tick: nothing was due

Took 0.2 s.

- pass: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; 0 failing)

## 3. Sent “Also warn me when a supplier's invoice is 20% above their last one.”; “The brief for Invoices”: Build it; stopped at “Invoices is ready”, left waiting. The builder said: The price-jump warning is built and tested. Invoices works exactly as it did until you press **Turn it on**, on the card. **What you'll see:** - When a supplier's invoice is 20% or more above their last one, it gets a warning like "35% above last (£1,000)". - A **Price jumps** list in Invoices shows every warned invoice, newest first. - The 20% is a line in Invoices' Setup, under Rules. Change it there and the warnings follow. - Each invoice now has an **Invoice date**. "Last one" means the previous invoice by date, or the order you entered them when there's no date. - A warning doesn't change approval. Invoices over 5,000 still need your approval, the same as before. **Checks, all passed on made-up invoices:** - £1,000 then £1,350 from the same supplier was warned at 35%. - An 11% rise, a supplier's first invoice and other suppliers' invoices were left alone. - With the line set to 10%,

Took 95.6 s.

- pass: a brief answered with Build it; a Ready card answered with Turn it on; the Ready card says /What changes/; the build made 0 module(s) (saw “The brief for Invoices” || “Invoices is ready” || Invoices is ready **What was built** - An Invoice date on each invoice; the last one is decided by date, or by the order entered when there's no date - A Warning on each invoice, e.g. '35% above last (£1,000)', cleared when it no longer applies - The 20% as a line in Invoices' Setup, under Rules, that you can reword or change - A Price jumps list in Invoices, newest first - Flag big invoices now a || none)
- pass: Invoices keeps its check(s), 0 failing (saw 1: big-invoices-need-approval.yaml; 0 failing)
- pass: errors: 0 (saw 0)

## 4. “Invoices is ready”: Turn it on; answered 1 card(s). The builder said: The price-jump warning is on in Invoices. From now on it checks every invoice you add or change, straight after the over-5,000 approval check. It has already run once, but you have no invoices yet, so there was nothing to warn about or flag. The 20% line is set under Rules in Invoices' Setup, where you can change it. When you enter an invoice, add its date so the warning compares it with that supplier's last invoice by date.

Took 6.1 s.

- pass: Invoices keeps its check(s), 0 failing (saw 3: big-invoices-need-approval.yaml, price-jump-line-can-change.yaml, price-jumps-are-warned.yaml; 0 failing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 137 lines.

## The world after

Invoices: Supplier (text), Amount (money), Approval (choice), Invoice date (date), Warning (text)


Rules: Line (text), Term (text), Value (number)

- line "Warn me when a supplier's invoice is 20% or more above their last one." [looked_up], term "Price jump" [looked_up], value 20 [looked_up]
