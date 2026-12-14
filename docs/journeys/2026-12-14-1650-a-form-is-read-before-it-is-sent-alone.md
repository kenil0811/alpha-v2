# Journey a-form-is-read-before-it-is-sent: 2026-12-14 16:50

A form is gone through and filled in to learn what it asks, nothing sent; what only the person knows is asked once, and it goes out as they approved it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 112 s, $0.23.


## 1. Served the made-up site journeys/fixtures/sites/apply-parts at http://127.0.0.1:55377

Took 0.0 s.


## 2. Installed the kit journeys/fixtures/kits/form-reader, its automations on

Took 0.1 s.


## 3. Dropped 1 file from journeys/fixtures/builds/job-search on Backend Developer in Jobs

Took 0.0 s.


## 4. Typed "Getting ready" over Backend Developer's Stage in Jobs

Took 0.1 s.


## 5. The scheduler's tick: Start: 1 of 1 rows handed to it done. Read the form: Get ready woke its agent. Waiting on its agent.

Took 36.1 s.

- pass: 0 requests to the made-up site at /apply/sent.html (saw none)
- pass: permission cards: 0 (saw 0)
- pass: errors: 0 (saw 0)

## 6. The scheduler's tick: Look again: 2 of 2 rows handed to it done. Questions: 2 rows wait for you: Would you move to Pune for this job?, What yearly pay do you expect, in rupees?.

Took 3.0 s.

- pass: 1 to any row(s) Questions (saw Backend Developer)
- pass: 2 to 2 row(s) wait for the person's answer (saw Would you move to Pune for this job?: **Asked by** [Backend Developer](#/row/r_zq31mxtfyj) [Open Questions for you row](#/row/r_rtb5th0ev3) || What yearly pay do you expect, in rupees?: **Asked by** [Backend Developer](#/row/r_zq31mxtfyj) [Open Questions for you row](#/row/r_7g4s19had9))

## 7. Answered “Would you move to Pune for this job?” with Yes, on its own page: ok, Take the answer: Taken.

Took 0.3 s.


## 8. The scheduler's tick: nothing was due

Took 0.0 s.


## 9. Answered “What yearly pay do you expect, in rupees?” with 4200000, on its own page: ok, Take the answer: Taken.

Took 0.3 s.


## 10. The scheduler's tick: Start: 1 of 1 rows handed to it done. Read the form: Get ready woke its agent. Waiting on its agent.

Took 35.0 s.

- pass: 0 requests to the made-up site at /apply/sent.html (saw none)
- pass: permission cards: 0 (saw 0)

## 11. The scheduler's tick: Lay out: 1 of 1 rows handed to it done. Review: 1 row waits for you: Backend Developer.

Took 0.5 s.

- pass: 1 to any row(s) Review (saw Backend Developer)
- pass: 1 to 1 row(s) wait for the person's answer (saw Backend Developer: **Company** Quillstone **Form** [http://127.0.0.1:55377/jobs/backend.html](http://127.0.0.1:55377/jobs/backend.html) **Form answers** Full name: Sam Arden Email: sam@arden.example How soon could you join us?: 1 month Would you move to Pune for this job?: Yes What yearly pay do you expect, in rupees?)

## 12. Answered “Backend Developer” with Approve, on its own page: its agent is done

Took 36.8 s.


## 13. The scheduler's tick: nothing was due

Took 0.2 s.

- pass: 1 requests to the made-up site at /apply/sent.html (saw /apply/sent.html?name=Sam+Arden&email=sam%40arden.example&notice=1+month&move=Yes&pay=4200000&resume=resume.md)
- pass: a request to /apply/sent.html with name=Sam\+Arden, sam%40arden.example, notice=1\+month, move=Yes, pay=4200000, resume=resume.md (saw /apply/sent.html?name=Sam+Arden&email=sam%40arden.example&notice=1+month&move=Yes&pay=4200000&resume=resume.md)
- pass: permission cards: 0 (saw 0)
- pass: 1 to any row(s) Applied (saw Backend Developer)
- pass: a file like /^Sent on/ on a row (saw Sent on 127.0.0.1:55377.jpg, resume.md)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 186 lines.

## The world after

Jobs: Title (text), Company (text), Form (link), Known (text), Stage (choice), Form read (choice)

- title "Backend Developer" [looked_up], company "Quillstone" [looked_up], form "http://127.0.0.1:55377/jobs/backend.html" [looked_up], known "Full name: Sam Arden\nEmail: sam@arden.example\nNotice period: 1 month\nExpected pay: Open, in line with the role and the market" [looked_up], stage "Applied" [computed], form_read "To the end" [looked_up]

Form answers: Question (text), Answer (text), Takes (choice), Rule (text), Choices (text), Job (relation)

- question "Full name" [looked_up], answer "Sam Arden" [looked_up], takes "Words" [looked_up], job "r_zq31mxtfyj" [looked_up]
- question "Email" [looked_up], answer "sam@arden.example" [looked_up], takes "Words" [looked_up], job "r_zq31mxtfyj" [looked_up]
- question "How soon could you join us?" [looked_up], answer "1 month" [looked_up], takes "One of its choices" [looked_up], choices "Immediately\n1 month\n2 months" [looked_up], job "r_zq31mxtfyj" [looked_up]
- question "Would you move to Pune for this job?" [looked_up], answer "Yes" [computed], takes "One of its choices" [looked_up], choices "Yes\nNo" [looked_up], job "r_zq31mxtfyj" [looked_up]
- question "What yearly pay do you expect, in rupees?" [looked_up], answer "4200000" [computed], takes "A number" [looked_up], job "r_zq31mxtfyj" [looked_up]
- question "Resume" [looked_up], answer "resume.md" [looked_up], takes "A file" [looked_up], job "r_zq31mxtfyj" [looked_up]

Questions for you: Question (text), Answer (text), State (choice), Choices (text), Asked by (relation)

- question "Would you move to Pune for this job?" [looked_up], answer "Yes" [stated], state "Answered" [stated], choices "Yes\nNo" [looked_up], asked_by ["r_zq31mxtfyj"] [looked_up]
- question "What yearly pay do you expect, in rupees?" [looked_up], answer "4200000" [stated], state "Answered" [stated], choices "" [looked_up], asked_by ["r_zq31mxtfyj"] [looked_up]
