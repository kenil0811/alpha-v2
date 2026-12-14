# Journey an-application-goes-out-on-one-yes: 2026-12-14 16:52

The yes at the review of an application is the yes to sending it: filled in and sent as they saw it, with no second card

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 26 s, $0.16.


## 1. Served the made-up site journeys/fixtures/sites/apply at http://127.0.0.1:55516

Took 0.0 s.


## 2. Installed the kit journeys/fixtures/kits/applications, its automations on

Took 0.1 s.


## 3. Dropped 1 file from journeys/fixtures/builds/job-search on Backend Developer in Jobs

Took 0.0 s.


## 4. Typed "Shortlisted" over Backend Developer's Status in Jobs

Took 0.1 s.


## 5. The scheduler's tick: Prepare answers: 1 of 1 rows handed to it done. Review: 1 row waits for you: Backend Developer.

Took 0.2 s.

- pass: 1 to 1 row(s) wait for the person's answer (saw Backend Developer: **Company** Quillstone **Resume** [resume.md](#/file/15d5b140832d6e4aeb9325f600a45fbde9951675b819282df0348d83c1ac70e6) **Answers** Full name: Sam Arden Email: sam@arden.example Why Quillstone?: Quillstone moves money for small shops, and I have kept payment services running for four years. Notice pe)
- pass: 0 requests to the made-up site at /apply/sent.html (saw none)

## 6. Answered “Backend Developer” with Approve, on its own page: its agent is done

Took 25.7 s.


## 7. The scheduler's tick: nothing was due

Took 0.2 s.

- pass: 1 requests to the made-up site at /apply/sent.html (saw /apply/sent.html?name=Sam+Arden&email=sam%40arden.example&resume=resume.md&why=Quillstone+moves+money+for+small+shops%2C+and+I+have+kept+payment+services+running+for+four+years.&notice=1+month)
- pass: a request to /apply/sent.html with name=Sam\+Arden, sam%40arden.example, kept\+payment\+services\+running, notice=1\+month, resume=resume.md (saw /apply/sent.html?name=Sam+Arden&email=sam%40arden.example&resume=resume.md&why=Quillstone+moves+money+for+small+shops%2C+and+I+have+kept+payment+services+running+for+four+years.&notice=1+month)
- pass: permission cards: 0 (saw 0)
- pass: 1 to any row(s) Applied (saw Backend Developer)
- pass: a file like /^Sent on/ on a row (saw Sent on 127.0.0.1:55516.jpg, resume.md)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 55 lines.

## The world after

Jobs: Title (text), Company (text), Form (link), Answers (text), Status (choice)

- title "Backend Developer" [looked_up], company "Quillstone" [looked_up], form "http://127.0.0.1:55516/apply/backend.html" [looked_up], answers "Full name: Sam Arden\nEmail: sam@arden.example\nWhy Quillstone?: Quillstone moves money for small shops, and I have kept payment services running for four years.\nNotice period: 1 month" [computed], status "Applied" [computed]
