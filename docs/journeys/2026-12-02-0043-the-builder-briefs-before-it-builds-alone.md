# Journey the-builder-briefs-before-it-builds: 2026-12-02 00:43

New module asks about the work, then puts a brief on one card, and builds nothing before Build it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 190 s, $1.31.


## 1. Sent “I want to keep on top of the jobs my plumbers go out on.”; “How do jobs reach your plumbers today?”: I or the office book them by phone; stopped at “The brief for Plumbing jobs”, left waiting. The builder said: I've put the full plan for your plumbing jobs on a card for you to approve. Nothing is built yet: I'll start when you press Build it. Because jobs are booked by phone, nothing needs connecting. Whoever takes the call adds the job. You'll get: - **A list of every job:** customer, phone, address, the work, which plumber, the day and time it's booked for, where it stands (booked through to invoiced), the price and notes. - **Ready-made views:** today, this week by plumber, waiting on parts, and finished but not invoiced. - **An overview page:** today's jobs for each plumber, jobs running late, and money still to invoice. I left out quoting, invoicing and stock. If you want any of those, or want something else changed, tell me in your own words and I'll put a new plan on a card.

Took 35.5 s.

- pass: tables: 0 (saw 0: )
- pass: at least 1 question(s) before the brief; no question asks about /\btables?\b|\bfields?\b|\bcolumns?\b/ (saw “How do jobs reach your plumbers today?” || none did)
- pass: a brief answered with Build it (saw “The brief for Plumbing jobs”)
- pass: the brief says /how we.ll know/ (saw The brief for Plumbing jobs **The job** I want to keep on top of the jobs my plumbers go out on. Jobs are booked by phone, by me or the office. **What it keeps** Every job: the customer, their phone and address, what the job is, which plumber is on it, the day and time it's booked for, where it stands (booked, in progress, waiting on parts, done, invoiced, cancelled), the quoted and final price, a)
- pass: errors: 0 (saw 0)

## 2. “The brief for Plumbing jobs”: Build it; stopped at “Plumbing jobs is ready”, left waiting. The builder said: Plumbing jobs is built and ready to use. I couldn't check the overview page or the Late list on your real jobs because you don't have any in it yet. The page displays correctly with no jobs in it, and its working-out was proven on made-up jobs. Once your first job goes late, have a quick look that it shows up in the Late list. All four checks from the plan passed on made-up jobs: - **Late jobs:** jobs booked before today and still open come up as running late. Cancelled, finished and upcoming jobs don't. - **Today by plumber:** today's jobs are grouped under each plumber, showing time, customer, address and the work. - **Done but not invoiced:** these jobs are totalled using the final price, or the quoted price where there's no final one. Two jobs at £180 and £90 came to £270. - **New plumbers:** a plumber you add can be picked on a job straight away. What you have now: - **Jobs:** a lis

Took 154.3 s.

- pass: every module has a business case (saw Plumbing jobs: Every job the plumbers go out on: customer, address, the work, which plumber, when, where it stands and what it's worth)
- pass: a table(s) named like /job/ (saw Plumbers, Jobs)
- pass: at least 3 step(s) in the build, each ticked (saw A Jobs list to fill in from the phone call: customer, phone, address, job, plumber, booked day and time, status, quoted and final price, notes (done); Your plumbers, kept in Setup so you can add or remove them (done); Saved views: Today, This week by plumber, Waiting on parts, Done but not invoiced, and a status board (done); A Jobs overview page: today per plumber, late jobs, money waiting to be invoiced (done); Tests on made-up jobs that prove each check above (done))
- pass: a Ready card answered with Turn it on; every How we'll know line of the brief is on the Ready card (saw “Plumbing jobs is ready” || 4 line(s), all there)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 182 lines.

## The world after

Plumbers: Name (text), Phone (phone), Active (choice)


Jobs: Customer (text), Customer phone (phone), Address (text), Job (text), Plumber (relation), Booked for (date), Status (choice), Quoted price (money), Final price (money), Notes (notes)
