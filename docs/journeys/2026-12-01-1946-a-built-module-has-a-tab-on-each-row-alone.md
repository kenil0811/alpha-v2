# Journey a-built-module-has-a-tab-on-each-row: 2026-12-01 19:46

A module built from a year of jobs keeps a Report tab on each customer, drawn on a real row

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 137 s, $0.90.


## 1. Sent “Here are this year's jobs. Keep our customers and their jobs, and on each customer show me a report of their jobs this year, what we charged them and what is still to invoice.” with 1 file(s); “We'd build Customers & Jobs: your customers, their jobs, and a report on each customer. D…”: Yes, that's it; answered 1 card(s). The builder said: I've built Customers & Jobs. It holds your 4 customers and the 10 jobs from your file, and each customer has a report of their 2026 jobs, what you charged and what's still to invoice. **Still to invoice: £1,560 across three jobs** | Customer | Jobs this year | Charged | Still to invoice | |---|---|---|---| | Pine Row Flats | 2 | £1,590 | £980 (two radiators, 21 Oct) | | Sugar Co | 2 | £490 | £340 (dishwasher feed, 14 Aug) | | Oat Mill Bakery | 3 | £860 | £240 (proving cabinet leak, 11 Nov) | | Lakeside Dental | 3 | £660 | nothing, all invoiced | **What's in it** - **Customers:** one entry each. Each shows its number of jobs, total charged, amount still to invoice and date of last job. There are empty fields for contact, email, phone and address for you to fill in. - **Jobs:** each job sits under its customer with its date, plumber, what was done, charged, cost and whether it's invoiced. 

Took 136.7 s.

- pass: rows in Customers: at least 4 (saw 4)
- waits on builder step 3: at least 1 tab(s) on Customers (saw no tabs)
- pass: Lakeside Dental's Report tab shows (saw it shows)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 97 lines.

## The world after

Customers: Name (text), Contact (text), Email (email), Phone (phone), Address (text), Notes (notes), Jobs (summary), Charged (summary), To invoice (summary), Last job (summary)

- name "Lakeside Dental" [looked_up], jobs 3 [computed], charged {"amount":660,"currency":"GBP"} [computed], to_invoice {"amount":0,"currency":"GBP"} [computed], last_job "2026-09-09" [computed]
- name "Oat Mill Bakery" [looked_up], jobs 3 [computed], charged {"amount":860,"currency":"GBP"} [computed], to_invoice {"amount":240,"currency":"GBP"} [computed], last_job "2026-11-11" [computed]
- name "Sugar Co" [looked_up], jobs 2 [computed], charged {"amount":490,"currency":"GBP"} [computed], to_invoice {"amount":340,"currency":"GBP"} [computed], last_job "2026-08-14" [computed]
- name "Pine Row Flats" [looked_up], jobs 2 [computed], charged {"amount":1590,"currency":"GBP"} [computed], to_invoice {"amount":980,"currency":"GBP"} [computed], last_job "2026-10-21" [computed]

Jobs: Job (text), Customer (relation), Date (date), Plumber (choice), Charged (money), Cost (money), Invoiced (choice)

- job "Fixed a leaking sink in surgery 2" [looked_up], customer "r_d81qzkgg6z" [looked_up], date "2026-01-12" [looked_up], plumber "Dan" [looked_up], charged {"amount":180,"currency":"GBP"} [looked_up], cost {"amount":45,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "Replaced the boiler pressure valve" [looked_up], customer "r_5cpxfd01dc" [looked_up], date "2026-02-03" [looked_up], plumber "Priya" [looked_up], charged {"amount":420,"currency":"GBP"} [looked_up], cost {"amount":160,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "Unblocked the staff kitchen drain" [looked_up], customer "r_e6mgzd3zdh" [looked_up], date "2026-03-18" [looked_up], plumber "Dan" [looked_up], charged {"amount":150,"currency":"GBP"} [looked_up], cost {"amount":20,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "New tap in the waiting room toilet" [looked_up], customer "r_d81qzkgg6z" [looked_up], date "2026-04-07" [looked_up], plumber "Priya" [looked_up], charged {"amount":260,"currency":"GBP"} [looked_up], cost {"amount":90,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "Burst pipe in flat 4" [looked_up], customer "r_xk5rjtkxjr" [looked_up], date "2026-05-22" [looked_up], plumber "Dan" [looked_up], charged {"amount":610,"currency":"GBP"} [looked_up], cost {"amount":140,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "Serviced the water heater" [looked_up], customer "r_5cpxfd01dc" [looked_up], date "2026-06-30" [looked_up], plumber "Dan" [looked_up], charged {"amount":200,"currency":"GBP"} [looked_up], cost {"amount":35,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "Moved the dishwasher feed" [looked_up], customer "r_e6mgzd3zdh" [looked_up], date "2026-08-14" [looked_up], plumber "Priya" [looked_up], charged {"amount":340,"currency":"GBP"} [looked_up], cost {"amount":110,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
- job "Annual check of the water lines" [looked_up], customer "r_d81qzkgg6z" [looked_up], date "2026-09-09" [looked_up], plumber "Dan" [looked_up], charged {"amount":220,"currency":"GBP"} [looked_up], cost {"amount":30,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- job "Replaced two radiators" [looked_up], customer "r_xk5rjtkxjr" [looked_up], date "2026-10-21" [looked_up], plumber "Priya" [looked_up], charged {"amount":980,"currency":"GBP"} [looked_up], cost {"amount":520,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
- job "Leak under the proving cabinet" [looked_up], customer "r_5cpxfd01dc" [looked_up], date "2026-11-11" [looked_up], plumber "Priya" [looked_up], charged {"amount":240,"currency":"GBP"} [looked_up], cost {"amount":55,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
