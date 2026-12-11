# Journey a-built-module-has-a-tab-on-each-row: 2026-12-11 01:48

A module built from a year of jobs keeps a Report tab on each customer, drawn on a real row

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 262 s, $2.10.


## 1. Sent “Here are this year's jobs. Keep our customers and their jobs, and on each customer show me a report of their jobs this year, what we charged them and what is still to invoice.” with 1 file(s); “The brief for Customers & Jobs”: Build it; stopped at “Customers & Jobs is ready”, left waiting. The builder said: Customers & Jobs is built. It isn't in your Alpha yet: it's waiting for you to press **Turn it on** on the Ready card. Only one of the four checks has an automatic test: a customer with no jobs this year shows £0 charged and £0 to invoice. The other three couldn't be tested that way because the test set-up wouldn't link a job to its customer. I checked them by hand on made-up jobs instead, and they were right: - **This year only:** a customer with three jobs, one from 2025, showed 2. - **Total charged:** it showed £420 for £120 + £300. - **Still to invoice:** it showed £300, the one job not invoiced. **What you'll find once it's on:** - **Customers:** each one with their number of jobs, total charged and what's still to invoice, plus a list of just the customers who still need invoicing. - **Jobs:** every job with its date, customer, plumber, what was done, charged, cost and whether it's

Took 221.7 s.

- pass: a Ready card answered with Turn it on; the build made 0 module(s) (saw “Customers & Jobs is ready” || none)
- pass: errors: 0 (saw 0)

## 2. “Customers & Jobs is ready”: Turn it on; answered 1 card(s). The builder said: Customers & Jobs is on, with your 4 customers and 10 jobs from jobs-2026.csv. Nothing in it runs by itself: it updates whenever you add or change a job. The file wouldn't import directly because its amounts have no currency, so I entered each job from it myself, in pounds as assumed. The Lakeside Dental and Pine Row Flats Reports show the same figures as your file. | Customer | Jobs this year | Charged | Still to invoice | |---|---|---|---| | Lakeside Dental | 3 | £660 | £0 | | Oat Mill Bakery | 3 | £860 | £240 | | Sugar Co | 2 | £490 | £340 | | Pine Row Flats | 2 | £1,590 | £980 | That's £1,560 still to invoice across 3 jobs, all on the **Not invoiced** list. When you invoice a job, change it to Yes and it drops off that list and out of the customer's Report total. Only one of the checks has an automatic test that reruns: a customer with no jobs this year shows nothing owed. The other t

Took 40.3 s.

- pass: rows in Customers: at least 4 (saw 4)
- pass: at least 1 tab(s) on Customers (saw Report)
- pass: Lakeside Dental's Report tab shows (saw it shows)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 229 lines.

## The world after

Customers: Name (text), Jobs (summary), Charged (summary), To invoice (summary), Last job (summary)

- name "Lakeside Dental" [looked_up], jobs 3 [computed], charged {"amount":660,"currency":"GBP"} [computed], to_invoice {"amount":0,"currency":"GBP"} [computed], last_job "2026-09-09" [computed]
- name "Oat Mill Bakery" [looked_up], jobs 3 [computed], charged {"amount":860,"currency":"GBP"} [computed], to_invoice {"amount":240,"currency":"GBP"} [computed], last_job "2026-11-11" [computed]
- name "Sugar Co" [looked_up], jobs 2 [computed], charged {"amount":490,"currency":"GBP"} [computed], to_invoice {"amount":340,"currency":"GBP"} [computed], last_job "2026-08-14" [computed]
- name "Pine Row Flats" [looked_up], jobs 2 [computed], charged {"amount":1590,"currency":"GBP"} [computed], to_invoice {"amount":980,"currency":"GBP"} [computed], last_job "2026-10-21" [computed]

Jobs: Job (text), Date (date), Plumber (text), Charged (money), Cost (money), Invoiced (choice), Customer (relation)

- job "Fixed a leaking sink in surgery 2" [looked_up], date "2026-01-12" [looked_up], plumber "Dan" [looked_up], charged {"amount":180,"currency":"GBP"} [looked_up], cost {"amount":45,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_s5wrsw79kg" [looked_up]
- job "Replaced the boiler pressure valve" [looked_up], date "2026-02-03" [looked_up], plumber "Priya" [looked_up], charged {"amount":420,"currency":"GBP"} [looked_up], cost {"amount":160,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_6z4x2yjfrg" [looked_up]
- job "Unblocked the staff kitchen drain" [looked_up], date "2026-03-18" [looked_up], plumber "Dan" [looked_up], charged {"amount":150,"currency":"GBP"} [looked_up], cost {"amount":20,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_xstn0w2b4q" [looked_up]
- job "New tap in the waiting room toilet" [looked_up], date "2026-04-07" [looked_up], plumber "Priya" [looked_up], charged {"amount":260,"currency":"GBP"} [looked_up], cost {"amount":90,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_s5wrsw79kg" [looked_up]
- job "Burst pipe in flat 4" [looked_up], date "2026-05-22" [looked_up], plumber "Dan" [looked_up], charged {"amount":610,"currency":"GBP"} [looked_up], cost {"amount":140,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_kmpp23vdhd" [looked_up]
- job "Serviced the water heater" [looked_up], date "2026-06-30" [looked_up], plumber "Dan" [looked_up], charged {"amount":200,"currency":"GBP"} [looked_up], cost {"amount":35,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_6z4x2yjfrg" [looked_up]
- job "Moved the dishwasher feed" [looked_up], date "2026-08-14" [looked_up], plumber "Priya" [looked_up], charged {"amount":340,"currency":"GBP"} [looked_up], cost {"amount":110,"currency":"GBP"} [looked_up], invoiced "No" [looked_up], customer "r_xstn0w2b4q" [looked_up]
- job "Annual check of the water lines" [looked_up], date "2026-09-09" [looked_up], plumber "Dan" [looked_up], charged {"amount":220,"currency":"GBP"} [looked_up], cost {"amount":30,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up], customer "r_s5wrsw79kg" [looked_up]
- job "Replaced two radiators" [looked_up], date "2026-10-21" [looked_up], plumber "Priya" [looked_up], charged {"amount":980,"currency":"GBP"} [looked_up], cost {"amount":520,"currency":"GBP"} [looked_up], invoiced "No" [looked_up], customer "r_kmpp23vdhd" [looked_up]
- job "Leak under the proving cabinet" [looked_up], date "2026-11-11" [looked_up], plumber "Priya" [looked_up], charged {"amount":240,"currency":"GBP"} [looked_up], cost {"amount":55,"currency":"GBP"} [looked_up], invoiced "No" [looked_up], customer "r_6z4x2yjfrg" [looked_up]
