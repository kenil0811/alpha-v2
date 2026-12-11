# Journey a-build-keeps-each-rule-on-rules: 2026-12-11 21:30

A person names the rules they want to change: each one is a line on the module's Rules

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 173 s, $1.12.


## 1. Sent “We deliver bread to cafes. Keep a list of our cafes, starting with Rosa's, The Mill and Bean There, and each day's deliveries, which I type in. Every evening at 6, mark a delivery Late when it arrived after the cafe's promised time, and mark a cafe At risk when it had more late deliveries this week than my limit. I want to be able to change two rules myself: which cafes are key accounts, and how many late deliveries in a week put a cafe at risk. Just build it: skip the questions.”; stopped at “Cafe Deliveries is ready”, left waiting. The builder said: I've built Cafe Deliveries and all five of its tests pass. It stays off until you press **Turn it on** on the Ready card. Nothing is in your Alpha before that. **What you get:** - **Cafes:** starts with Rosa's, The Mill and Bean There. Each cafe has a promised time. The evening check fills in key account, late this week and At risk. - **Deliveries:** you type in the cafe, the date and the time it arrived. The evening check marks it Late or On time. - **Lists:** At risk cafes, Key accounts, and Late deliveries this week. - **Your two rules:** both are lines you change in your own words, under Rules on Setup. - **At risk:** a cafe with more late deliveries this week than your limit. - **Key accounts:** the cafes you name there. - **Evening check:** runs every day at 6pm. It marks each delivery Late if it arrived after the cafe's promised time, and On time if it arrived on or before it. The

Took 165.5 s.

- pass: a Ready card answered with Turn it on; the build made 0 module(s) (saw “Cafe Deliveries is ready” || none)
- pass: errors: 0 (saw 0)

## 2. “Cafe Deliveries is ready”: Turn it on; answered 1 card(s). The builder said: Cafe Deliveries is on, and the Evening check will next run tonight at 6pm and every evening after that. The first run found nothing to mark yet, which is what I expected. Rosa's, The Mill and Bean There are all in, with 0 late this week and marked OK. There are no deliveries yet, and no cafe has a promised time. Your At risk rule is in place: a cafe is at risk at more than 2 late deliveries in a week. The 2 is my guess, so change it to your own limit. Nothing needed fixing. To get it working: - **Promised times:** type each cafe's promised time, like 07:30. Until a cafe has one, its deliveries won't be marked. - **Key accounts:** add a line under Key accounts in the cafe rules on Setup, for example "Rosa's and The Mill are key accounts." Until then no cafe is marked as one. - **Deliveries:** type in each day's deliveries with the time they arrived, like 08:15.

Took 7.6 s.

- pass: the build made 1 module(s) (saw Cafe Deliveries)
- pass: a place on Rules (a table written as text, or one of its headings) matching /key/ (saw Cafe rules | Key accounts | At risk)
- pass: a line of a table written as text matching /late/ (saw A cafe is at risk when it has more than 2 late deliveries in a week. (read: Late this week At least 3))
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 139 lines.

## The world after

Cafes: Name (text), Promised time (text), Key account (choice), Late this week (number), Risk (choice)

- name "Rosa's" [looked_up], key_account "No" [computed], late_this_week 0 [computed], risk "OK" [computed]
- name "The Mill" [looked_up], key_account "No" [computed], late_this_week 0 [computed], risk "OK" [computed]
- name "Bean There" [looked_up], key_account "No" [computed], late_this_week 0 [computed], risk "OK" [computed]

Deliveries: Date (date), Arrived at (text), Status (choice), Cafe (relation)


Cafe rules: Rule (text), Heading (choice), Field (text), Test (choice), Value (text)

- rule "A cafe is at risk when it has more than 2 late deliveries in a week." [looked_up], heading "At risk" [looked_up], field "Late this week" [looked_up], test "At least" [looked_up], value "3" [looked_up]
