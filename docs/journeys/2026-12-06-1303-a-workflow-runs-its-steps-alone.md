# Journey a-workflow-runs-its-steps: 2026-12-06 13:03

A workflow runs its steps in order: a board that is down is named while the rest are read, each step keeps the rows it wrote and its view counts them as its records say, a job shortlisted by hand is picked up, a source switched off is passed by, and a step that fails stops the run until Run again from that step

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 421 s, $0.00.


## 1. Served the made-up site journeys/fixtures/sites/jobs at http://127.0.0.1:64643

Took 0.0 s.


## 2. Installed the kit journeys/fixtures/kits/job-watch, its automations on

Took 0.1 s.

- pass: a workflow(s) named like /Find jobs/, with steps /^Source jobs$/ → /^Rank jobs$/ → /^Shortlist$/ (saw Find jobs (every day at 07:00): Source jobs → Rank jobs → Shortlist; Prepare an application (when a row of Jobs becomes Shortlisted): Open an application → Write the cover note)
- pass: a workflow(s) named like /Prepare an application/, starting /shortlisted/ (saw Find jobs (every day at 07:00): Source jobs → Rank jobs → Shortlist; Prepare an application (when a row of Jobs becomes Shortlisted): Open an application → Write the cover note)
- pass: 6 source(s) kept as rows of a setup table (saw Sources (6 rows), Search rules (5 rows))

## 3. Pressed Run now on Find jobs: ok, Source jobs: 5 of 6 rows of Sources done. Quarry Jobs failed: http://127.0.0.1:64643/boards/quarry/ answered 404. Rank jobs: 16 ranked, 6 fit. Shortlist: 3 shortlisted: Head of Product, Senior Product Manager, Payments, Product Lead, Patient App.

Took 181.7 s.

- pass: the newest run of the workflow /Find jobs/ ended ok, saying /Quarry Jobs failed/ (saw ok: Source jobs: 5 of 6 rows of Sources done. Quarry Jobs failed: http://127.0.0.1:64643/boards/quarry/ answered 404. Rank jobs: 16 ranked, 6 fit. Shortlist: 3 shortlisted: Head of Product, Senior Product Manager, Payments, Product Lead, Patient App.)
- pass: the step /Source jobs/ of /Find jobs/ added 16 and changed 0 row(s), by its run's lines (saw added 16, changed 0)
- pass: the step /Rank jobs/ of /Find jobs/ added 0 and changed 16 row(s), by its run's lines (saw added 0, changed 16)
- pass: the step /Shortlist/ of /Find jobs/ added 0 and changed 3 row(s), by its run's lines (saw added 0, changed 3)
- pass: 1 row(s) named like /^Head of Product$/ in a table like /^Jobs$/ (saw Head of Product)
- pass: 3 to 3 row(s) Shortlisted (saw Head of Product; Product Lead, Patient App; Senior Product Manager, Payments)
- pass: the counts of /Find jobs/'s view equal what each step's run did by its records (saw Source jobs: 5 of 6 done, Jobs 16 added 0 changed; Rank jobs: Jobs 0 added 16 changed, 10 Must have, 16 caught; Shortlist: Jobs 0 added 3 changed, 3 Shortlist)
- pass: errors: 0 (saw 0)

## 4. The scheduler's tick: Open an application: 3 of 3 rows handed to it done. Write the cover note: 3 cover notes begun.

Took 0.3 s.

- pass: the newest run of the workflow /Prepare an application/ ended ok (saw ok: Open an application: 3 of 3 rows handed to it done. Write the cover note: 3 cover notes begun.)
- pass: the step /Open/ of /Prepare/ added 3 and changed any row(s), by its run's lines (saw added 3, changed 0)
- pass: the step /cover note/ of /Prepare/ added any and changed 3 row(s), by its run's lines (saw added 0, changed 3)
- pass: the counts of /Prepare an application/'s view equal what each step's run did by its records (saw Open an application: 3 of 3 done, Applications 3 added 0 changed; Write the cover note: Applications 0 added 3 changed)
- pass: every row Shortlisted picked up by a table like /Applications/ (saw 3, all picked up)
- pass: errors: 0 (saw 0)

## 5. Typed "Shortlisted" over Product Manager, Checkout's Status in Jobs

Took 0.0 s.


## 6. The scheduler's tick: Open an application: 1 of 1 rows handed to it done. Write the cover note: 1 cover note begun.

Took 0.3 s.

- pass: the step /Open/ of /Prepare/ added 1 and changed any row(s), by its run's lines (saw added 1, changed 0)
- pass: 4 to 4 row(s) Shortlisted (saw Head of Product; Product Manager, Checkout; Product Lead, Patient App; Senior Product Manager, Payments)
- pass: every row Shortlisted picked up by a table like /Applications/ (saw 4, all picked up)
- pass: errors: 0 (saw 0)

## 7. Served the made-up site journeys/fixtures/sites/jobs in its posting-down state at http://127.0.0.1:64643

Took 0.0 s.


## 8. Switched Kestrel Work off in Sources

Took 0.0 s.


## 9. The scheduler's tick: Find jobs stopped at Rank jobs: the posting for Senior Product Manager, Open Banking did not open (200).

Took 112.4 s.

- pass: the newest run of the workflow /Find jobs/ ended failed, saying /stopped at Rank jobs/ (saw failed: Find jobs stopped at Rank jobs: the posting for Senior Product Manager, Open Banking did not open (200).)
- pass: the step /Source jobs/ of /Find jobs/ added 1 and changed any row(s), by its run's lines (saw added 1, changed 0)
- pass: 1 row(s) named like /Open Banking/ in a table like /^Jobs$/ (saw Senior Product Manager, Open Banking)
- pass: 0 row(s) named like /Clinics/ in a table like /^Jobs$/ (saw none)
- pass: 2 requests to the made-up site at /boards/kestrel/ (saw /boards/kestrel/, /boards/kestrel/)
- pass: 4 to 4 row(s) Shortlisted (saw Head of Product; Product Manager, Checkout; Product Lead, Patient App; Senior Product Manager, Payments)

## 10. The scheduler's tick: Find jobs stopped at Rank jobs: the posting for Senior Product Manager, Open Banking did not open (200).

Took 118.0 s.

- pass: the newest run of the workflow /Find jobs/ ended failed, saying /stopped at Rank jobs/ (saw failed: Find jobs stopped at Rank jobs: the posting for Senior Product Manager, Open Banking did not open (200).)

## 11. Served the made-up site journeys/fixtures/sites/jobs in its next-day state at http://127.0.0.1:64643

Took 0.0 s.


## 12. Answered “Find jobs did not finish 2 times: Find jobs stopped at Rank jobs: the posting for Senior Product Manager, Open Banking did not open (200).” with Run again from Rank jobs, on its own page: ok, Rank jobs: 1 ranked, 1 fit. Shortlist: 1 shortlisted: Senior Product Manager, Open Banking.

Took 8.1 s.

- pass: the newest run of the workflow /Find jobs/ ended ok, saying /^Rank jobs: 1 ranked, 1 fit\. Shortlist: 1 shortlisted/ (saw ok: Rank jobs: 1 ranked, 1 fit. Shortlist: 1 shortlisted: Senior Product Manager, Open Banking.)
- pass: 5 to 5 row(s) Shortlisted (saw Head of Product; Product Manager, Checkout; Product Lead, Patient App; Senior Product Manager, Payments; Senior Product Manager, Open Banking)
- pass: the counts of /Find jobs/'s view equal what each step's run did by its records (saw Source jobs: 4 of 5 done; Rank jobs: Jobs 0 added 1 changed, 2 caught; Shortlist: Jobs 0 added 1 changed, 1 Shortlist)

## 13. The scheduler's tick: Open an application: 1 of 1 rows handed to it done. Write the cover note: 1 cover note begun.

Took 0.3 s.

- pass: the step /Open/ of /Prepare/ added 1 and changed any row(s), by its run's lines (saw added 1, changed 0)
- pass: every row Shortlisted picked up by a table like /Applications/ (saw 5, all picked up)

The journal verifies, rows included: 93 lines.

## The world after

Sources: Name (text), Kind (choice), Address (link)

- name "Northgate Jobs" [looked_up], kind "Board" [looked_up], address "http://127.0.0.1:64643/boards/northgate/" [looked_up]
- name "Riverline Careers Board" [looked_up], kind "Board" [looked_up], address "http://127.0.0.1:64643/boards/riverline/" [looked_up]
- name "Kestrel Work" [looked_up], kind "Board" [looked_up], address "http://127.0.0.1:64643/boards/kestrel/" [looked_up]
- name "Quarry Jobs" [looked_up], kind "Board" [looked_up], address "http://127.0.0.1:64643/boards/quarry/" [looked_up]
- name "Brightwell" [looked_up], kind "Careers page" [looked_up], address "http://127.0.0.1:64643/careers/brightwell/" [looked_up]
- name "Tallowmere" [looked_up], kind "Careers page" [looked_up], address "http://127.0.0.1:64643/careers/tallowmere/" [looked_up]

Jobs: Title (text), Company (text), Location (text), Salary (text), Pay (number), Link (link), About (text), Fit (choice), Score (number), Status (choice)

- title "Head of Product" [looked_up], company "Fernbrook Bank" [looked_up], location "Remote (UK)" [looked_up], salary "£90,000 – £100,000" [looked_up], pay 90000 [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-101.html" [looked_up], about "Head of Product Fernbrook Bank Location: Remote (UK) Salary: £90,000 – £100,000 Posted: 2026-12-04 Reference: NG-101 Fernbrook is a digital bank for small firms across the UK. You will own the roadmap for your area, work with design and engineering every day, and talk to customer" [looked_up], fit "Fits" [looked_up], score 4 [looked_up], status "Shortlisted" [looked_up]
- title "Product Director" [looked_up], company "Mossgiel Energy" [looked_up], location "Manchester" [looked_up], salary "£105,000" [looked_up], pay 105000 [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-102.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Product Manager, Internal Tools" [looked_up], company "Corrie Logistics" [looked_up], location "London" [looked_up], salary "£58,000" [looked_up], pay 58000 [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-103.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Senior Product Manager, Stores" [looked_up], company "Ostrander Retail" [looked_up], location "London (office)" [looked_up], salary "£74,000" [looked_up], pay 74000 [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-114.html" [looked_up], about "Senior Product Manager, Stores Ostrander Retail Location: London (office) Salary: £74,000 Posted: 2026-12-02 Reference: NG-114 Ostrander has 140 stores selling outdoor clothing across the UK. You will own the roadmap for your area, work with design and engineering every day, and " [looked_up], fit "Fits" [looked_up], score 0 [looked_up]
- title "Sales Director" [looked_up], company "Ostrander Retail" [looked_up], location "London" [looked_up], salary "£110,000" [looked_up], pay 110000 [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-115.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Product Owner, Claims" [looked_up], company "Pellow Insurance" [looked_up], location "Remote (UK)" [looked_up], salary "Not stated" [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-116.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Marketing Manager" [looked_up], company "Fernbrook Bank" [looked_up], location "London" [looked_up], salary "£76,000" [looked_up], pay 76000 [looked_up], link "http://127.0.0.1:64643/boards/riverline/job/RL-209.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Product Manager, Checkout" [looked_up], company "Kettle & Co" [looked_up], location "London (hybrid)" [looked_up], salary "£70,000 – £72,000" [looked_up], pay 70000 [looked_up], link "http://127.0.0.1:64643/boards/riverline/job/RL-215.html" [looked_up], about "Product Manager, Checkout Kettle & Co Location: London (hybrid) Salary: £70,000 – £72,000 Posted: 2026-12-03 Reference: RL-215 Kettle & Co sells homeware online and from four shops in London. You will own the roadmap for your area, work with design and engineering every day, and " [looked_up], fit "Fits" [looked_up], score 0 [looked_up], status "Shortlisted" [stated]
- title "Associate Product Manager" [looked_up], company "Kettle & Co" [looked_up], location "London" [looked_up], salary "£45,000" [looked_up], pay 45000 [looked_up], link "http://127.0.0.1:64643/boards/riverline/job/RL-216.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Product Lead, Patient App" [looked_up], company "Larkspur Health" [looked_up], location "Remote (UK)" [looked_up], salary "£82,000" [looked_up], pay 82000 [looked_up], link "http://127.0.0.1:64643/boards/kestrel/job/KS-31.html" [looked_up], about "Product Lead, Patient App Larkspur Health Location: Remote (UK) Salary: £82,000 Posted: 2026-12-05 Reference: KS-31 Larkspur runs an app that lets patients book and talk to their GP practice. You will own the roadmap for your area, work with design and engineering every day, and " [looked_up], fit "Fits" [looked_up], score 3 [looked_up], status "Shortlisted" [looked_up]
- title "Senior Data Engineer" [looked_up], company "Larkspur Health" [looked_up], location "Remote (UK)" [looked_up], salary "£92,000" [looked_up], pay 92000 [looked_up], link "http://127.0.0.1:64643/boards/kestrel/job/KS-32.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Senior Product Manager, Growth" [looked_up], company "Halden Labs" [looked_up], location "Berlin" [looked_up], salary "€95,000" [looked_up], pay 95000 [looked_up], link "http://127.0.0.1:64643/boards/kestrel/job/KS-33.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Senior Product Manager, Payments" [looked_up], company "Brightwell" [looked_up], location "Remote, UK" [looked_up], salary "£80k–£90k" [looked_up], pay 80000 [looked_up], link "http://127.0.0.1:64643/careers/brightwell/roles/senior-product-manager-payments.html" [looked_up], about "Senior Product Manager, Payments Brightwell builds payment tools for small firms. Where Remote, UK Pay £80k–£90k Team Product Tell us about something you shipped that you are proud of. Write to people@brightwell.example." [looked_up], fit "Fits" [looked_up], score 4 [looked_up], status "Shortlisted" [looked_up]
- title "Content Designer" [looked_up], company "Brightwell" [looked_up], location "Remote, UK" [looked_up], salary "£60k" [looked_up], pay 60000 [looked_up], link "http://127.0.0.1:64643/careers/brightwell/roles/content-designer.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Group Product Manager" [looked_up], company "Tallowmere" [looked_up], location "London, hybrid" [looked_up], salary "£88k–£95k" [looked_up], pay 88000 [looked_up], link "http://127.0.0.1:64643/careers/tallowmere/roles/group-product-manager.html" [looked_up], about "Group Product Manager Tallowmere is a savings app with 600,000 members. Where London, hybrid Pay £88k–£95k Team Product Tell us about something you shipped that you are proud of. Write to people@tallowmere.example." [looked_up], fit "Fits" [looked_up], score 0 [looked_up]
- title "Product Manager, Mobile" [looked_up], company "Tallowmere" [looked_up], location "Edinburgh" [looked_up], salary "£75k–£80k" [looked_up], pay 75000 [looked_up], link "http://127.0.0.1:64643/careers/tallowmere/roles/product-manager-mobile.html" [looked_up], fit "Not a fit" [looked_up], score 0 [looked_up]
- title "Senior Product Manager, Open Banking" [looked_up], company "Fernbrook Bank" [looked_up], location "Remote (UK)" [looked_up], salary "£85,000" [looked_up], pay 85000 [looked_up], link "http://127.0.0.1:64643/boards/northgate/job/NG-120.html" [looked_up], about "Senior Product Manager, Open Banking Fernbrook Bank Location: Remote (UK) Salary: £85,000 Posted: 2026-12-06 Reference: NG-120 Fernbrook is a digital bank for small firms across the UK. You will lead the payments and open banking work that lets our customers pay and get paid in s" [looked_up], fit "Fits" [looked_up], score 4 [looked_up], status "Shortlisted" [looked_up]

Applications: Note (text), Job (relation)

- note "I am writing about the Head of Product role at Fernbrook Bank." [looked_up], job "r_mxjrmjy1d4" [looked_up]
- note "I am writing about the Product Lead, Patient App role at Larkspur Health." [looked_up], job "r_rmcdyhbwjh" [looked_up]
- note "I am writing about the Senior Product Manager, Payments role at Brightwell." [looked_up], job "r_a61eqhchxn" [looked_up]
- note "I am writing about the Product Manager, Checkout role at Kettle & Co." [looked_up], job "r_vkdvv8eqv5" [looked_up]
- note "I am writing about the Senior Product Manager, Open Banking role at Fernbrook Bank." [looked_up], job "r_a7yktt7v09" [looked_up]

Search rules: Line (text), Need (choice), Measures (text), Test (choice), Value (text)

- line "Title mentions Product" [looked_up], need "Must have" [looked_up], measures "Title" [looked_up], test "Mentions" [looked_up], value "Product" [looked_up]
- line "Pay is at least 70000" [looked_up], need "Must have" [looked_up], measures "Pay" [looked_up], test "At least" [looked_up], value "70,000" [looked_up]
- line "Location mentions London or Remote" [looked_up], need "Must have" [looked_up], measures "Location" [looked_up], test "Mentions" [looked_up], value "London, Remote" [looked_up]
- line "Location mentions Remote" [looked_up], need "Counts a lot" [looked_up], measures "Location" [looked_up], test "Mentions" [looked_up], value "Remote" [looked_up]
- line "About mentions payments or banking" [looked_up], need "Counts a little" [looked_up], measures "About" [looked_up], test "Mentions" [looked_up], value "payment, bank" [looked_up]
