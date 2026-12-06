# Journey a-job-search-runs-as-workflows: 2026-12-06 01:23

A job search built on New module is a workflow of steps: its boards are rows, its stages run in order, and a shortlisted job starts the next

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Failed** in 696 s, $4.24.


## 1. Served the made-up site journeys/fixtures/sites/jobs at http://127.0.0.1:52211

Took 0.0 s.


## 2. Sent “I'm looking for a senior product job. Every morning at 7, go through these job boards and careers pages and keep every new job in my Jobs list: http://127.0.0.1:52211/boards/northgate/, http://127.0.0.1:52211/boards/riverline/, http://127.0.0.1:52211/boards/kestrel/, http://127.0.0.1:52211/boards/quarry/, http://127.0.0.1:52211/careers/brightwell/ and http://127.0.0.1:52211/careers/tallowmere/. I only want product roles in London or remote in the UK, paying at least £70,000. Rank them for me: remote counts a lot, fintech or payments counts a little. Shortlist the best, at most 3 a day. For every job that gets shortlisted, start an application with my resume tailored to that job. My resume is in the file I brought in.” with 1 file(s); “When a job is shortlisted, how far should the application go before you take over?”: Ready to send: tailored resume and note, I send it; “The brief for Job search”: Build it; “Add to Job search's Terms, under “What fits”: “Only product roles: the title says Product…”: Keep; “Add to Job search's Terms, under “What fits”: “Only in London or remote in the UK”?”: Keep; “Add to Job search's Terms, under “What fits”: “Paying at least £70,000 (the bottom of the…”: Keep; “Add to Job search's Terms, under “What fits”: “Leave out junior titles: Associate; Junior…”: Keep; “Add to Job search's Terms, under “Ranking”: “A remote job scores 3 points”?”: Keep; “Add to Job search's Terms, under “Ranking”: “A fintech or payments job scores 1 point”?”: Keep; “Add to Job search's Terms, under “Shortlist”: “Shortlist at most 3 new jobs a day”?”: Keep; stopped at “Job search is ready”, left waiting. The builder said: All 7 of your lines are kept now, so Job search is complete. It's still off until you press **Turn it on** on the Ready card. **Your lines:** - **What fits:** the title says Product; London or remote in the UK; at least £70,000 at the bottom of the range, in pounds; no Associate, Junior, Intern or Graduate titles. - **Ranking:** remote scores 3, fintech or payments scores 1, and higher pay wins a tie. - **Shortlist:** at most 3 new jobs a day. **When you press Turn it on:** it reads your boards straight away, then again every morning at 7. Going by what I saw on the boards today, the first shortlist should be: - Fernbrook Bank, Head of Product - Brightwell, Senior Product Manager, Payments - Larkspur Health, Product Lead Each one then gets your tailored resume and a short note under **Ready to send**, for you to send yourself. The Quarry board will be listed as unreadable on each run unt

Took 665.8 s.

- **FAIL**: a brief answered with Build it; a Ready card answered with Turn it on; the automations of what it built are paused; at least 2 workflow(s) drawn on the brief (saw “The brief for Job search” || “Job search is ready” || Morning read (paused), Start applications (paused) || ✗ 0)
- **FAIL**: a workflow(s) starting /07:00/, with steps /read|source|find|collect/ → /rank|score/ → /shortlist/ (saw Morning read (every day at 07:00): Morning read; Start applications (when Jobs changes, and when someone presses Start application on a row of Jobs): Start applications)
- **FAIL**: a workflow(s) starting /shortlisted/, with steps /appl/ → /tailor|resume/ (saw Morning read (every day at 07:00): Morning read; Start applications (when Jobs changes, and when someone presses Start application on a row of Jobs): Start applications)
- pass: 6 source(s) kept as rows of a setup table (saw Sources (6 rows), Terms (7 rows), Resume (1 rows))
- pass: at most 0 step(s) that copy another (saw none among 2 step(s))
- pass: errors: 0 (saw 0)

## 3. “Job search is ready”: Turn it on; answered 1 card(s). The builder said: Job search didn't turn on when you pressed the button. Each automation needs a passing try of its own before it can switch on, and the tests I ran earlier didn't count as that. I've now run both tries and both passed: - **Morning read:** on made-up boards it kept a new job, judged it a fit and shortlisted it. It turned down a job in Leeds and named a board that had gone. - **Start applications:** it started a tailored application, ready to send, using only facts in the resume. I can't see from here whether they've switched on. If the Ready card still shows **Turn it on**, press it once more and it does a first run straight away. Otherwise the first run is tomorrow, Monday 7 December, at 7:00. The first run may ask you once whether it can read your job sites.

Took 29.9 s.

- **FAIL**: the automations of what it built are on (saw ✗ Morning read (paused), Start applications (paused))
- **FAIL**: the newest run of the workflow starting /07:00/ ended ok, saying /quarry/ (saw it never ran)
- **FAIL**: 1 to 3 row(s) Shortlisted (saw none)
- **FAIL**: 1 row(s) named like /^Head of Product/ in a table like /^jobs?$/ (saw none)
- pass: errors: 0 (saw 0)

## 4. The scheduler's tick: nothing was due

Took 0.0 s.

- **FAIL**: every row Shortlisted picked up by a table like /appl/ (saw no rows Shortlisted)
- pass: errors: 0 (saw 0)

## 5. **No row Product Manager, Checkout in Jobs.**

Took 0.0 s.


## 6. The scheduler's tick: nothing was due

Took 0.0 s.

- **FAIL**: 2 to 4 row(s) Shortlisted (saw none)
- **FAIL**: every row Shortlisted picked up by a table like /appl/ (saw no rows Shortlisted)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 397 lines.

## The world after

Jobs: Title (text), Company (text), Location (text), Pay (text), Lowest pay (money), Highest pay (money), Link (link), Also on (text), Posted (date), First seen (date), Remote (choice), Fintech or payments (choice), Fit (choice), Why (text), Score (number), Status (choice), How to apply (text), Details (text), Notes (notes)


Sources: Name (text), Address (link), Layout (choice), Company (text), Last read (date), Last result (text)

- name "Northgate" [looked_up], address "http://127.0.0.1:52211/boards/northgate/" [looked_up], layout "Hireboard board" [looked_up]
- name "Riverline" [looked_up], address "http://127.0.0.1:52211/boards/riverline/" [looked_up], layout "Hireboard board" [looked_up]
- name "Kestrel" [looked_up], address "http://127.0.0.1:52211/boards/kestrel/" [looked_up], layout "Hireboard board" [looked_up]
- name "Quarry" [assumed], address "http://127.0.0.1:52211/boards/quarry/" [assumed], layout "Hireboard board" [assumed], last_result "Not found when looked at on 6 Dec 2026" [assumed]
- name "Brightwell" [looked_up], address "http://127.0.0.1:52211/careers/brightwell/" [looked_up], layout "Careers page" [looked_up], company "Brightwell" [looked_up]
- name "Tallowmere" [looked_up], address "http://127.0.0.1:52211/careers/tallowmere/" [looked_up], layout "Careers page" [looked_up], company "Tallowmere" [looked_up]

Terms: Line (text), Heading (choice), Term (choice), Value (text)

- line "Only product roles: the title says Product" [looked_up], term "Role words" [looked_up], value "Product" [looked_up]
- line "Only in London or remote in the UK" [looked_up], term "Places" [looked_up], value "London, remote in the UK" [looked_up]
- line "Paying at least £70,000 (the bottom of the range, in pounds)" [looked_up], term "Lowest pay" [looked_up], value "70000" [looked_up]
- line "Leave out junior titles: Associate; Junior; Intern; Graduate" [looked_up], term "Leave out titles with" [looked_up], value "Associate; Junior; Intern; Graduate" [looked_up]
- line "A remote job scores 3 points" [looked_up], term "Remote points" [looked_up], value "3" [looked_up]
- line "A fintech or payments job scores 1 point" [looked_up], term "Fintech or payments points" [looked_up], value "1" [looked_up]
- line "Shortlist at most 3 new jobs a day" [looked_up], term "Shortlist per day" [looked_up], value "3" [looked_up]

Applications: Job (relation), Role (text), Tailored resume (text), Note (text), Apply to (email), How to apply (text), Status (choice), Started (date), Notes (notes)


Resume: Name (text), Text (text), File (file)

- name "Sam Arden, product manager" [looked_up], text "# Sam Arden\n\nProduct manager · London · sam@arden.example\n\nNine years building products people pay for, five of them in payments and banking. I like small\nteams, talking to customers every week, and shipping in slices.\n\n## Experience\n\n**Senior Product Manager, Lendle** (a lender to small firms), London · 2022 to now\n- Own the loan application: cut the time to a decision from three days to four hours.\n- Lead a team of seven engineers and two designers.\n- Moved the firm's card payments to a new provider with no downtime.\n\n**Product Manager, Pocketfold** (a savings app), London · 2019 to 2022\n- Launched round-ups, used by 40% of members within a year.\n- Ran weekly interviews with members; wrote the research playbook the team still uses.\n\n**Business Analyst, Hartwell Insurance**, Leeds · 2016 to 2019\n- Mapped the claims process and wrote the case for moving it online.\n\n## Projects\n\n- **Open banking checker**: a side project that reads a firm's bank feed and flags late payers.\n- **Mentoring**: mentor four new product managers through a London meetup.\n\n## Skills\n\nDiscovery and customer interviews · roadmaps · payments and open banking · SQL · writing specs\nthat engineers like · leading small teams" [looked_up], file "15d5b140832d6e4aeb9325f600a45fbde9951675b819282df0348d83c1ac70e6" [looked_up]
