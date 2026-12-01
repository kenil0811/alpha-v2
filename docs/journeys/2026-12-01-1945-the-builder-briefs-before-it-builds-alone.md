# Journey the-builder-briefs-before-it-builds: 2026-12-01 19:45

New module asks about the work, then puts a brief on one card, and builds nothing before Build it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 66 s, $0.37.


## 1. Sent “I want to keep on top of the jobs my plumbers go out on.”; stopped at “We'd build Plumbing Jobs that does A, B and C. Does that meet your need?”, left waiting. The builder said: I haven't built anything yet. Before I do, I've sent you a card describing what I'd build, and I'll start once you say yes. **Plumbing Jobs** would: - **Keep every job:** the customer, the address, what's wrong, which plumber, when it's booked and its status. The statuses would run Booked → On the way → In progress → Done → Invoiced, plus "Needs return visit" and "Cancelled". - **Show the day at a glance:** today's and this week's jobs for each plumber, on a calendar and on a board grouped by status. - **Flag what slips:** jobs past their booked time that aren't done, return visits not booked yet, and finished jobs not invoiced. I've assumed three things, so please correct any that are wrong: - You book the jobs yourself and enter them here. Nothing comes in from another system yet. - Customers and plumbers are kept as contacts, so you can see each customer's past jobs. - For money, each

Took 12.8 s.

- pass: tables: 0 (saw 0: )
- waits on builder step 3: at least 1 question(s) before the brief; no question asks about /\btables?\b|\bfields?\b|\bcolumns?\b/ (saw ✗ none || none did)
- waits on builder step 3: a brief answered with Build it (saw ✗ none; its cards: “We'd build Plumbing Jobs that does A, B and C. Does that meet your need?” (Yes, that's it / Yes, and also / Not this))
- waits on builder step 3: the brief says /how we.ll know/ (saw ✗ no brief)
- pass: errors: 0 (saw 0)

## 2. “We'd build Plumbing Jobs that does A, B and C. Does that meet your need?”: Yes, that's it; answered 1 card(s). The builder said: I've built Plumbing Jobs and it's ready for your first job. It's empty for now: add each job as you book it. **What it keeps:** one row per job. Each row has the customer, their phone number, the address, the problem (as free notes), the plumber, the booked day and time, and the status. It also has a return-visit date, the price, whether it's been invoiced, and the date the work was finished. New jobs start as "Booked" and "not invoiced". Customers and plumbers are saved as contacts, so you can open any customer and see all their past jobs. **Views across the top:** - **Today** (opens by default): today's jobs, grouped by plumber. - **This week:** a calendar of booked jobs. - **By status:** a board running from Booked through to Done or Needs return visit. - **Slipping:** jobs past their booked day that aren't done. - **Return visit to book:** jobs that need another visit but don't have 

Took 53.2 s.

- pass: every module has a business case (saw Plumbing Jobs: Every job the plumbers go out on: customer, address, problem, plumber, booked time, status, price and whether it's invoiced)
- pass: a table(s) named like /job/ (saw Jobs)
- waits on builder step 3: at least 3 step(s) in the build, each ticked (saw ✗ no steps)
- waits on builder step 3: a Ready card answered with Turn it on; every How we'll know line of the brief is on the Ready card (saw ✗ none || ✗ no brief no Ready card)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 81 lines.

## The world after

Jobs: Job (text), Customer (person), Phone (phone), Address (text), Problem (notes), Plumber (person), Booked for (date), Status (choice), Return visit (date), Price (money), Invoiced (choice), Done on (date)
