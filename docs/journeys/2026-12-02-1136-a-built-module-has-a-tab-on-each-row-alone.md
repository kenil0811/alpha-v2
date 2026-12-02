# Journey a-built-module-has-a-tab-on-each-row: 2026-12-02 11:36

A module built from a year of jobs keeps a Report tab on each customer, drawn on a real row

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 204 s, $1.69.


## 1. Sent “Here are this year's jobs. Keep our customers and their jobs, and on each customer show me a report of their jobs this year, what we charged them and what is still to invoice.” with 1 file(s); “When you invoice a job, what do you want to note on it?”: Just Yes / No, as in the file; “The brief for Customers”: Build it; stopped at “Customers is ready”, left waiting. The builder said: Customers is built and ready: your 4 customers and their 10 jobs from this year's file, with a Report on each customer. There's a card in your window for you to turn it on. **Each customer's Report shows** this year's jobs, what you charged and what is still to invoice. Clicking a figure opens the jobs behind it: | Customer | Jobs | Charged | Still to invoice | |---|---|---|---| | Pine Row Flats | 2 | £1,590 | £980 | | Oat Mill Bakery | 3 | £860 | £240 | | Sugar Co | 2 | £490 | £340 | | Lakeside Dental | 3 | £660 | £0 | **Not invoiced yet:** a list of jobs that brings together the 3 open jobs, £1,560 in all. **How I checked it:** - The reports on all 4 customers match the file. - I tried it on made-up jobs that included one from last year, and that job was left out. - I looked at the drawn Report on Pine Row Flats and Lakeside Dental. **Things to know:** - **Currency:** the file gave non

Took 203.7 s.

- pass: rows in Customers: at least 4 (saw 4)
- pass: at least 1 tab(s) on Customers (saw Report)
- pass: Lakeside Dental's Report tab shows (saw it shows)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 227 lines.

## The world after

Customers: Name (text), Contact email (email), Phone (phone), Address (text), Notes (notes), Jobs (summary), Charged (summary), To invoice (summary), Last job (summary)

- name "Lakeside Dental" [looked_up], jobs 3 [computed], charged {"amount":660,"currency":"GBP"} [computed], to_invoice {"amount":0,"currency":"GBP"} [computed], last_job "2026-09-09" [computed]
- name "Oat Mill Bakery" [looked_up], jobs 3 [computed], charged {"amount":860,"currency":"GBP"} [computed], to_invoice {"amount":240,"currency":"GBP"} [computed], last_job "2026-11-11" [computed]
- name "Sugar Co" [looked_up], jobs 2 [computed], charged {"amount":490,"currency":"GBP"} [computed], to_invoice {"amount":340,"currency":"GBP"} [computed], last_job "2026-08-14" [computed]
- name "Pine Row Flats" [looked_up], jobs 2 [computed], charged {"amount":1590,"currency":"GBP"} [computed], to_invoice {"amount":980,"currency":"GBP"} [computed], last_job "2026-10-21" [computed]

Jobs: Date (date), Customer (relation), Plumber (choice), Job (text), Charged (money), Cost (money), Invoiced (choice), Notes (notes)

- date "2026-01-12" [looked_up], customer "r_6hd8qy8m0f" [looked_up], plumber "Dan" [looked_up], job "Fixed a leaking sink in surgery 2" [looked_up], charged {"amount":180,"currency":"GBP"} [looked_up], cost {"amount":45,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-02-03" [looked_up], customer "r_e3kq5tw6fk" [looked_up], plumber "Priya" [looked_up], job "Replaced the boiler pressure valve" [looked_up], charged {"amount":420,"currency":"GBP"} [looked_up], cost {"amount":160,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-03-18" [looked_up], customer "r_wp3nskwtd1" [looked_up], plumber "Dan" [looked_up], job "Unblocked the staff kitchen drain" [looked_up], charged {"amount":150,"currency":"GBP"} [looked_up], cost {"amount":20,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-04-07" [looked_up], customer "r_6hd8qy8m0f" [looked_up], plumber "Priya" [looked_up], job "New tap in the waiting room toilet" [looked_up], charged {"amount":260,"currency":"GBP"} [looked_up], cost {"amount":90,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-05-22" [looked_up], customer "r_99ag274pw0" [looked_up], plumber "Dan" [looked_up], job "Burst pipe in flat 4" [looked_up], charged {"amount":610,"currency":"GBP"} [looked_up], cost {"amount":140,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-06-30" [looked_up], customer "r_e3kq5tw6fk" [looked_up], plumber "Dan" [looked_up], job "Serviced the water heater" [looked_up], charged {"amount":200,"currency":"GBP"} [looked_up], cost {"amount":35,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-08-14" [looked_up], customer "r_wp3nskwtd1" [looked_up], plumber "Priya" [looked_up], job "Moved the dishwasher feed" [looked_up], charged {"amount":340,"currency":"GBP"} [looked_up], cost {"amount":110,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
- date "2026-09-09" [looked_up], customer "r_6hd8qy8m0f" [looked_up], plumber "Dan" [looked_up], job "Annual check of the water lines" [looked_up], charged {"amount":220,"currency":"GBP"} [looked_up], cost {"amount":30,"currency":"GBP"} [looked_up], invoiced "Yes" [looked_up]
- date "2026-10-21" [looked_up], customer "r_99ag274pw0" [looked_up], plumber "Priya" [looked_up], job "Replaced two radiators" [looked_up], charged {"amount":980,"currency":"GBP"} [looked_up], cost {"amount":520,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
- date "2026-11-11" [looked_up], customer "r_e3kq5tw6fk" [looked_up], plumber "Priya" [looked_up], job "Leak under the proving cabinet" [looked_up], charged {"amount":240,"currency":"GBP"} [looked_up], cost {"amount":55,"currency":"GBP"} [looked_up], invoiced "No" [looked_up]
