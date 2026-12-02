# Journey the-builder-briefs-before-it-builds: 2026-12-02 11:36

New module asks about the work, then puts a brief on one card, and builds nothing before Build it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 233 s, $1.73.


## 1. Sent “I want to keep on top of the jobs my plumbers go out on.”; “How do jobs reach you today, and where do you keep track of them?”: Calls and texts; I keep them in my head or on paper; stopped at “The brief for Plumbing jobs”, left waiting. The builder said: I've put the plan for **Plumbing jobs** on a card. Nothing is built until you press "Build it", and you can change anything on it by telling me in your own words. Since jobs reach you by calls and texts, it starts with a quick form so you can add a job while you're still on the phone. Each morning at 7 it flags jobs with no plumber, jobs past their date, and finished jobs not yet invoiced after 3 days. You can change the 3 days.

Took 34.3 s.

- pass: tables: 0 (saw 0: )
- pass: at least 1 question(s) before the brief; no question asks about /\btables?\b|\bfields?\b|\bcolumns?\b/ (saw “How do jobs reach you today, and where do you keep track of them?” || none did)
- pass: a brief answered with Build it (saw “The brief for Plumbing jobs”)
- pass: the brief says /how we.ll know/ (saw The brief for Plumbing jobs **The job:** Keep on top of the jobs my plumbers go out on. **It keeps:** Each job: customer, address, what's wrong, which plumber, when, status, quote and invoiced amount. - Your plumbers, so jobs can be given to them and counted - Customers, so repeat visits to the same place show up **By itself:** Every morning at 7, flags jobs that need you: no plumber, overdue, or )
- pass: errors: 0 (saw 0)

## 2. “The brief for Plumbing jobs”: Build it; stopped at “Plumbing jobs is ready”, left waiting. The builder said: **Plumbing jobs** is built and waiting for you to turn it on. The morning check is paused until you press **Turn it on** on the card. It runs once straight away, then every day at 7am. **What you'll find:** - **Add a job:** a quick form to fill in while a customer is still on the phone. - **Lists:** jobs grouped by plumber (it opens on today's jobs), plus Open, Overdue, To invoice and No plumber. - **This week page:** how many jobs are booked, done, overdue, have no plumber, or still need invoicing, with today's jobs grouped by plumber. - **Morning check:** marks each job that needs you and clears the mark once it's sorted. It sends nothing to anyone. **Checks:** - **Passed, tested on made-up jobs:** - A job past its date and not done gets marked overdue. - An open job with no plumber gets marked as needing one. - A finished job not invoiced after 3 days gets marked to invoice. Changing 

Took 198.8 s.

- pass: every module has a business case (saw Plumbing jobs: Every job his plumbers go out on: who, where, when, what's wrong, its status, quote and invoice)
- pass: a table(s) named like /job/ (saw Plumbers, Customers, Settings, Jobs)
- pass: at least 3 step(s) in the build, each ticked (saw Jobs, plumbers and customers, with a quick form to add a job (done); Lists: Today by plumber, Open, Overdue, To invoice (done); A This week page with the totals (done); Every morning at 7, the overdue, no-plumber and to-invoice flags (done); Tests that prove each check, then left paused until you turn it on (done))
- pass: a Ready card answered with Turn it on; every How we'll know line of the brief is on the Ready card (saw “Plumbing jobs is ready” || 5 line(s), all there)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 236 lines.

## The world after

Plumbers: Name (text), Phone (phone), Active (choice), Notes (notes), Open jobs (summary)


Customers: Name (text), Phone (phone), Address (text), Notes (notes), Jobs (summary), Last job (summary)


Settings: Setting (text), Value (number)

- setting "Days after a job is done before it is flagged To invoice" [stated], value 3 [stated]

Jobs: Job (text), Customer (relation), Address (text), Plumber (relation), When (date), Status (choice), Done on (date), Quote (money), Invoiced (money), Needs attention (choice), Notes (notes)
