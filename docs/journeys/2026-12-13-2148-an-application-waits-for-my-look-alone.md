# Journey an-application-waits-for-my-look: 2026-12-13 21:48

What the person asked to see first is a step of the workflow that waits for them, each job on its own card

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 1332 s, $3.93.


## 1. Served the made-up site journeys/fixtures/sites/jobs at http://127.0.0.1:63527

Took 0.0 s.


## 2. Sent “Every morning at 7 read http://127.0.0.1:63527/boards/northgate/ and http://127.0.0.1:63527/boards/riverline/ and shortlist the best 2 product jobs in London. For each shortlisted job tailor my resume to it and show me. Once I approve, mark the job Applied. My resume is in the file I brought in.” with 1 file(s); “The brief for Job hunt”: Build it; stopped at “Job hunt is ready”, left waiting. The builder said: Job hunt is built and waiting for you on its card. Nothing runs until you press **Turn it on**, which starts it with one run straight away. After that it runs every morning at 7. **What it will do:** - **Every morning at 7:** read every page of Northgate and Riverline, keeping each job once. A job listed on both boards, like Fernbrook's Head of Product, is kept once. It keeps the product jobs in London and marks the rest "Not a fit", with the reason. - **Shortlist:** it ranks the new jobs that fit against your resume and shortlists the best 2, with why. It won't shortlist a job it has seen before. - **Your resume:** for each shortlisted job it rewords your summary, bullet points and skills to fit that job. Your headings, contact line, roles and dates stay as you wrote them. If a reworded line would change a figure or add a name you didn't write, your original line is kept. - **Your card:

Took 1080.6 s.

- pass: a brief answered with Build it; a Ready card answered with Turn it on (saw “The brief for Job hunt” || “Job hunt is ready”)
- pass: a workflow(s) starting /shortlisted/, with steps /tailor|resume/ → /review|show|look|approv|check/ → /appl|mark/ (saw Find jobs (every day at 07:00): Read boards → Narrow → Shortlist; Prepare application (when a job becomes Shortlisted): Tailor resume → Your look → Mark applied)
- pass: a workflow starting /shortlisted/ asks the person before its last step (saw Find jobs: Read boards → Narrow → Shortlist; Prepare application: Tailor resume → Your look (asks) → Mark applied)
- pass: errors: 0 (saw 0)

## 3. “Job hunt is ready”: Turn it on; answered 1 card(s). The builder said: Job hunt is on, and your two tailored resumes are waiting for you on cards now: Ostrander Retail's Senior Product Manager, Stores and Kettle & Co's Product Manager, Checkout. - **First run:** it read 9 jobs across both boards. 4 were product jobs in London, and the 2 above ranked best. - **Checked against the boards:** I opened the pages of 5 jobs it read and compared them with what it kept. All of them match: title, company, location, pay, date, reference and apply address. - **Your cards:** approve a resume and that job is marked Applied with today's date. Nothing is sent; you apply yourself by email. You can also ask for changes in your own words, or turn the job down. - **Next run:** tomorrow, 14 December, at 7am, and every morning after that. It only shortlists jobs it hasn't seen before.

Took 232.6 s.

- pass: 1 to 2 row(s) Shortlisted, now or before (saw Senior Product Manager, Stores; Product Manager, Checkout)
- pass: errors: 0 (saw 0)

## 4. The scheduler's tick: nothing was due

Took 1.4 s.


## 5. The scheduler's tick: nothing was due

Took 0.0 s.

- pass: 1 to 2 row(s) wait for the person's answer (saw Senior Product Manager, Stores: **Title** Senior Product Manager, Stores **Company** Ostrander Retail **Location** London (office) **Salary** £74,000 **Why** Senior Product Manager matches their level and includes weekly customer talks; gap: retail stores work, not payments or banking. **Tailored resume** # Sam Arden Product manag || Product Manager, Checkout: **Title** Product Manager, Checkout **Company** Kettle & Co **Location** London (hybrid) **Salary** £70,000 – £72,000 **Why** Checkout work is close to payments, with weekly customer talks; gap: Product Manager title is a step below senior. **Tailored resume** # Sam Arden Product manager · London · )
- pass: 0 to 0 row(s) Applied (saw none)
- pass: errors: 0 (saw 0)

## 6. Answered “Senior Product Manager, Stores” with Put the payments work first, on its own page: ok, Tailor resume: 1 of 1 rows handed to it done. Your look: 1 row waits for you: Senior Product Manager, Stores.

Took 11.2 s.


## 7. The scheduler's tick: nothing was due

Took 0.0 s.

- pass: 1 to 2 row(s) wait for the person's answer (saw Product Manager, Checkout: **Title** Product Manager, Checkout **Company** Kettle & Co **Location** London (hybrid) **Salary** £70,000 – £72,000 **Why** Checkout work is close to payments, with weekly customer talks; gap: Product Manager title is a step below senior. **Tailored resume** # Sam Arden Product manager · London ·  || Senior Product Manager, Stores: **Title** Senior Product Manager, Stores **Company** Ostrander Retail **Location** London (office) **Salary** £74,000 **Why** Senior Product Manager matches their level and includes weekly customer talks; gap: retail stores work, not payments or banking. **Tailored resume** # Sam Arden Product manag)
- pass: 0 to 0 row(s) Applied (saw none)

## 8. Answered “Product Manager, Checkout” with Approve, on its own page: ok, Mark applied: Marked Product Manager, Checkout Applied on 2026-12-13.

Took 6.0 s.


## 9. The scheduler's tick: nothing was due

Took 0.0 s.

- pass: 1 to 1 row(s) Applied (saw Product Manager, Checkout)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 351 lines.

## The world after

Boards: Board (text), Address (link)

- board "Northgate Jobs" [looked_up], address "http://127.0.0.1:63527/boards/northgate/" [looked_up]
- board "Riverline Careers Board" [looked_up], address "http://127.0.0.1:63527/boards/riverline/" [looked_up]

Resume: Name (text), Text (text)

- name "Sam Arden" [looked_up], text "# Sam Arden\n\nProduct manager · London · sam@arden.example\n\nNine years building products people pay for, five of them in payments and banking. I like small\nteams, talking to customers every week, and shipping in slices.\n\n## Experience\n\n**Senior Product Manager, Lendle** (a lender to small firms), London · 2022 to now\n- Own the loan application: cut the time to a decision from three days to four hours.\n- Lead a team of seven engineers and two designers.\n- Moved the firm's card payments to a new provider with no downtime.\n\n**Product Manager, Pocketfold** (a savings app), London · 2019 to 2022\n- Launched round-ups, used by 40% of members within a year.\n- Ran weekly interviews with members; wrote the research playbook the team still uses.\n\n**Business Analyst, Hartwell Insurance**, Leeds · 2016 to 2019\n- Mapped the claims process and wrote the case for moving it online.\n\n## Projects\n\n- **Open banking checker**: a side project that reads a firm's bank feed and flags late payers.\n- **Mentoring**: mentor four new product managers through a London meetup.\n\n## Skills\n\nDiscovery and customer interviews · roadmaps · payments and open banking · SQL · writing specs\nthat engineers like · leading small teams\n" [looked_up]

What fits: Line (text), Heading (choice), Field (text), Test (choice), Value (text)

- line "The location mentions London" [looked_up], heading "Must have" [looked_up], field "Location" [looked_up], test "Mentions" [looked_up], value "London" [looked_up]
- line "The title mentions Product" [looked_up], heading "Must have" [looked_up], field "Title" [looked_up], test "Mentions" [looked_up], value "Product" [looked_up]
- line "The work is close to my experience: payments, banking, customer research" [looked_up], heading "Best when" [looked_up], field "Jobs" [looked_up], test "Judged" [looked_up], value "The work is close to my experience: payments, banking, customer research" [looked_up]
- line "The role is at my level: senior product manager or a step up" [looked_up], heading "Best when" [looked_up], field "Jobs" [looked_up], test "Judged" [looked_up], value "The role is at my level: senior product manager or a step up" [looked_up]
- line "Shortlist at most 2 new jobs each morning" [looked_up], heading "How many" [looked_up], field "Jobs" [looked_up], test "Judged" [looked_up], value "Shortlist at most 2 new jobs each morning" [looked_up]

Jobs: Title (text), Company (text), Location (text), Salary (text), Top of pay (money), Posted (date), Reference (text), Link (link), Apply to (email), About the job (text), Status (choice), Fit (choice), Why (text), Tailored resume (text), What changed (text), Applied on (date), Board (relation)

- title "Head of Product" [looked_up], company "Fernbrook Bank" [looked_up], location "Remote (UK)" [looked_up], salary "£90,000 – £100,000" [looked_up], top_of_pay {"amount":100000,"currency":"GBP"} [looked_up], posted "2026-12-04" [looked_up], reference "NG-101" [looked_up], link "http://127.0.0.1:63527/boards/northgate/job/NG-101.html" [looked_up], apply_to "jobs@fernbrookbank.example" [looked_up], about_the_job "Fernbrook is a digital bank for small firms across the UK.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not a fit" [looked_up], why "Breaks: The location mentions London." [looked_up], board "r_55aehhmtwb" [looked_up]
- title "Product Director" [looked_up], company "Mossgiel Energy" [looked_up], location "Manchester" [looked_up], salary "£105,000" [looked_up], top_of_pay {"amount":105000,"currency":"GBP"} [looked_up], posted "2026-12-04" [looked_up], reference "NG-102" [looked_up], link "http://127.0.0.1:63527/boards/northgate/job/NG-102.html" [looked_up], apply_to "jobs@mossgielenergy.example" [looked_up], about_the_job "Mossgiel supplies green energy to homes in the north of England.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not a fit" [looked_up], why "Breaks: The location mentions London." [looked_up], board "r_55aehhmtwb" [looked_up]
- title "Product Manager, Internal Tools" [looked_up], company "Corrie Logistics" [looked_up], location "London" [looked_up], salary "£58,000" [looked_up], top_of_pay {"amount":58000,"currency":"GBP"} [looked_up], posted "2026-12-03" [looked_up], reference "NG-103" [looked_up], link "http://127.0.0.1:63527/boards/northgate/job/NG-103.html" [looked_up], apply_to "jobs@corrielogistics.example" [looked_up], about_the_job "Corrie moves parcels for online shops from three warehouses.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not shortlisted" [looked_up], fit "Fair fit" [looked_up], why "Product Manager, a step below their senior level; internal tools at a parcel firm, not payments or banking; does include weekly customer talks. Ranked 3 of 4." [looked_up], board "r_55aehhmtwb" [looked_up]
- title "Senior Product Manager, Stores" [looked_up], company "Ostrander Retail" [looked_up], location "London (office)" [looked_up], salary "£74,000" [looked_up], top_of_pay {"amount":74000,"currency":"GBP"} [looked_up], posted "2026-12-02" [looked_up], reference "NG-114" [looked_up], link "http://127.0.0.1:63527/boards/northgate/job/NG-114.html" [looked_up], apply_to "jobs@ostranderretail.example" [looked_up], about_the_job "Ostrander has 140 stores selling outdoor clothing across the UK.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Shortlisted" [looked_up], fit "Strong fit" [looked_up], why "Senior Product Manager matches their level and includes weekly customer talks; gap: retail stores work, not payments or banking." [looked_up], tailored_resume "# Sam Arden\n\nProduct manager · London · sam@arden.example\n\nFive of my nine years building products people pay for were in payments and banking. I like small teams, talking to customers every week, and shipping in slices.\n\n## Experience\n\n**Senior Product Manager, Lendle** (a lender to small firms), London · 2022 to now\n- Own the loan application: cut the time to a decision from three days to four hours.\n- Lead a team of seven engineers and two designers.\n- Moved the firm's card payments to a new provider with no downtime.\n\n**Product Manager, Pocketfold** (a savings app), London · 2019 to 2022\n- Launched round-ups, used by 40% of members within a year.\n- Ran weekly interviews with members; wrote the research playbook the team still uses.\n\n**Business Analyst, Hartwell Insurance**, Leeds · 2016 to 2019\n- Mapped the claims process and wrote the case for moving it online.\n\n## Projects\n\n- **Open banking checker**: A side project that flags late payers from a firm's bank feed.\n- **Mentoring**: Mentor four new product managers through a London meetup.\n\n## Skills\n\nPayments and open banking · roadmaps · discovery and customer interviews · leading small teams · writing specs that engineers like · SQL\n" [computed], what_changed "Reworded 4 lines for Ostrander Retail (“Nine years building products people pay for, five…”; “a side project that reads a firm's bank feed and f…”; “mentor four new product managers through a London…”; “Discovery and customer interviews · roadmaps · pay…”). Asked for: Put the payments work first" [computed], board "r_55aehhmtwb" [looked_up]
- title "Sales Director" [looked_up], company "Ostrander Retail" [looked_up], location "London" [looked_up], salary "£110,000" [looked_up], top_of_pay {"amount":110000,"currency":"GBP"} [looked_up], posted "2026-12-02" [looked_up], reference "NG-115" [looked_up], link "http://127.0.0.1:63527/boards/northgate/job/NG-115.html" [looked_up], apply_to "jobs@ostranderretail.example" [looked_up], about_the_job "Ostrander has 140 stores selling outdoor clothing across the UK.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not a fit" [looked_up], why "Breaks: The title mentions Product." [looked_up], board "r_55aehhmtwb" [looked_up]
- title "Product Owner, Claims" [looked_up], company "Pellow Insurance" [looked_up], location "Remote (UK)" [looked_up], salary "Not stated" [looked_up], posted "2026-12-01" [looked_up], reference "NG-116" [looked_up], link "http://127.0.0.1:63527/boards/northgate/job/NG-116.html" [looked_up], apply_to "jobs@pellowinsurance.example" [looked_up], about_the_job "Pellow insures vans and the people who drive them.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not a fit" [looked_up], why "Breaks: The location mentions London." [looked_up], board "r_55aehhmtwb" [looked_up]
- title "Marketing Manager" [looked_up], company "Fernbrook Bank" [looked_up], location "London" [looked_up], salary "£76,000" [looked_up], top_of_pay {"amount":76000,"currency":"GBP"} [looked_up], posted "2026-12-05" [looked_up], reference "RL-209" [looked_up], link "http://127.0.0.1:63527/boards/riverline/job/RL-209.html" [looked_up], apply_to "jobs@fernbrookbank.example" [looked_up], about_the_job "Fernbrook is a digital bank for small firms across the UK.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not a fit" [looked_up], why "Breaks: The title mentions Product." [looked_up], board "r_8ky7w5qfkz" [looked_up]
- title "Product Manager, Checkout" [looked_up], company "Kettle & Co" [looked_up], location "London (hybrid)" [looked_up], salary "£70,000 – £72,000" [looked_up], top_of_pay {"amount":72000,"currency":"GBP"} [looked_up], posted "2026-12-03" [looked_up], reference "RL-215" [looked_up], link "http://127.0.0.1:63527/boards/riverline/job/RL-215.html" [looked_up], apply_to "jobs@kettleco.example" [looked_up], about_the_job "Kettle & Co sells homeware online and from four shops in London.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Applied" [stated], fit "Strong fit" [looked_up], why "Checkout work is close to payments, with weekly customer talks; gap: Product Manager title is a step below senior." [looked_up], tailored_resume "# Sam Arden\n\nProduct manager · London · sam@arden.example\n\nNine years building products people pay for, five of them in payments and banking. I like talking to customers every week, small teams, and shipping in slices.\n\n## Experience\n\n**Senior Product Manager, Lendle** (a lender to small firms), London · 2022 to now\n- Own the loan application, cutting the time to a decision from three days to four hours.\n- Lead a team of two designers and seven engineers.\n- Moved the firm's card payments to a new provider with no downtime.\n\n**Product Manager, Pocketfold** (a savings app), London · 2019 to 2022\n- Launched round-ups, used by 40% of members within a year.\n- Talked to members every week in interviews; wrote the research playbook the team still uses.\n\n**Business Analyst, Hartwell Insurance**, Leeds · 2016 to 2019\n- Mapped the claims process and wrote the case for moving it online.\n\n## Projects\n\n- **Open banking checker**: A side project that reads a firm's bank feed and flags late payers.\n- **Mentoring**: Mentor four new product managers through a London meetup.\n\n## Skills\n\nRoadmaps · customer interviews and discovery · payments and open banking · writing specs that engineers like · leading small teams · SQL\n" [computed], what_changed "Reworded 7 lines for Kettle & Co (“Nine years building products people pay for, five…”; “Own the loan application: cut the time to a decisi…”; “Lead a team of seven engineers and two designers.”; “Ran weekly interviews with members; wrote the rese…”; “a side project that reads a firm's bank feed and f…”; “mentor four new product managers through a London…”; “Discovery and customer interviews · roadmaps · pay…”)." [computed], applied_on "2026-12-13" [computed], board "r_8ky7w5qfkz" [looked_up]
- title "Associate Product Manager" [looked_up], company "Kettle & Co" [looked_up], location "London" [looked_up], salary "£45,000" [looked_up], top_of_pay {"amount":45000,"currency":"GBP"} [looked_up], posted "2026-12-02" [looked_up], reference "RL-216" [looked_up], link "http://127.0.0.1:63527/boards/riverline/job/RL-216.html" [looked_up], apply_to "jobs@kettleco.example" [looked_up], about_the_job "Kettle & Co sells homeware online and from four shops in London.\n\nYou will own the roadmap for your area, work with design and engineering every day, and talk to customers every week." [looked_up], status "Not shortlisted" [looked_up], fit "Weak fit" [looked_up], why "Associate Product Manager at £45,000 is well below their senior level; homeware work, not payments. Ranked 4 of 4." [looked_up], board "r_8ky7w5qfkz" [looked_up]
