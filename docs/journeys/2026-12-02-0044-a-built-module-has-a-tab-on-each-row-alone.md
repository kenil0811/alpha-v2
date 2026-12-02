# Journey a-built-module-has-a-tab-on-each-row: 2026-12-02 00:44

A module built from a year of jobs keeps a Report tab on each customer, drawn on a real row

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 190 s, $1.48.


## 1. Sent “Here are this year's jobs. Keep our customers and their jobs, and on each customer show me a report of their jobs this year, what we charged them and what is still to invoice.” with 1 file(s); “When you say "this year" for a customer's jobs, which year do you mean?”: Calendar year (1 Jan to 31 Dec); “The brief for Customers & jobs”: Build it; stopped at “Customers & jobs is ready”, left waiting. The builder said: Customers & jobs is built, and it's on a card for you. It has no automations, so there's nothing that runs by itself to turn on. One thing isn't as planned: the check that last year's jobs are left out of a report won't re-run automatically after future changes. I couldn't get a saved test to link made-up jobs to a made-up customer. I checked it once by hand on made-up data instead: a £500 job from December 2025 was left out, and only the 2026 jobs were counted. **What you have:** - **Customers:** your 4 customers, each showing what is still to invoice and the date of their last job. - **Jobs:** all 10 jobs from your file, each on its customer, with date, job, plumber, charged, cost and whether it's invoiced. - **Report tab on each customer:** their jobs from 1 Jan to 31 Dec 2026, what they were charged, what is still to invoice, and the list of jobs behind it. Clicking a figure opens th

Took 190.2 s.

- pass: rows in Customers: at least 4 (saw 4)
- pass: at least 1 tab(s) on Customers (saw Report)
- pass: Lakeside Dental's Report tab shows (saw it shows)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 197 lines.

## The world after

Customers: Name (text), Email (email), Phone (phone), Notes (notes), Still to invoice (summary), Last job (summary)

- name "Lakeside Dental" [looked_up], still_to_invoice {"amount":0,"currency":"GBP"} [computed], last_job "2026-09-09" [computed]
- name "Oat Mill Bakery" [looked_up], still_to_invoice {"amount":240,"currency":"GBP"} [computed], last_job "2026-11-11" [computed]
- name "Sugar Co" [looked_up], still_to_invoice {"amount":340,"currency":"GBP"} [computed], last_job "2026-08-14" [computed]
- name "Pine Row Flats" [looked_up], still_to_invoice {"amount":980,"currency":"GBP"} [computed], last_job "2026-10-21" [computed]

Jobs: Customer (relation), Date (date), Job (text), Plumber (choice), Charged (money), Cost (money), Invoiced (choice)

- customer "r_ddsp1szfn7" [looked_up], date "2026-01-12" [looked_up], job "Fixed a leaking sink in surgery 2" [looked_up], plumber "Dan" [looked_up], charged {"amount":180,"currency":"GBP"} [looked_up], cost {"amount":45,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_rgtk31kt9v" [looked_up], date "2026-02-03" [looked_up], job "Replaced the boiler pressure valve" [looked_up], plumber "Priya" [looked_up], charged {"amount":420,"currency":"GBP"} [looked_up], cost {"amount":160,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_vqgaf186sy" [looked_up], date "2026-03-18" [looked_up], job "Unblocked the staff kitchen drain" [looked_up], plumber "Dan" [looked_up], charged {"amount":150,"currency":"GBP"} [looked_up], cost {"amount":20,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_ddsp1szfn7" [looked_up], date "2026-04-07" [looked_up], job "New tap in the waiting room toilet" [looked_up], plumber "Priya" [looked_up], charged {"amount":260,"currency":"GBP"} [looked_up], cost {"amount":90,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_9hxys1f7pn" [looked_up], date "2026-05-22" [looked_up], job "Burst pipe in flat 4" [looked_up], plumber "Dan" [looked_up], charged {"amount":610,"currency":"GBP"} [looked_up], cost {"amount":140,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_rgtk31kt9v" [looked_up], date "2026-06-30" [looked_up], job "Serviced the water heater" [looked_up], plumber "Dan" [looked_up], charged {"amount":200,"currency":"GBP"} [looked_up], cost {"amount":35,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_vqgaf186sy" [looked_up], date "2026-08-14" [looked_up], job "Moved the dishwasher feed" [looked_up], plumber "Priya" [looked_up], charged {"amount":340,"currency":"GBP"} [looked_up], cost {"amount":110,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
- customer "r_ddsp1szfn7" [looked_up], date "2026-09-09" [looked_up], job "Annual check of the water lines" [looked_up], plumber "Dan" [looked_up], charged {"amount":220,"currency":"GBP"} [looked_up], cost {"amount":30,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- customer "r_9hxys1f7pn" [looked_up], date "2026-10-21" [looked_up], job "Replaced two radiators" [looked_up], plumber "Priya" [looked_up], charged {"amount":980,"currency":"GBP"} [looked_up], cost {"amount":520,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
- customer "r_rgtk31kt9v" [looked_up], date "2026-11-11" [looked_up], job "Leak under the proving cabinet" [looked_up], plumber "Priya" [looked_up], charged {"amount":240,"currency":"GBP"} [looked_up], cost {"amount":55,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
