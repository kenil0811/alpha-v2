# Journey a-build-gives-a-task-by-code: 2026-12-11 21:44

A person asks for a task when something comes due: the workflow's own code gives it, once, and a test proves it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 97 s, $0.75.


## 1. Sent “Keep a list of our vans and the day each one's MOT runs out, starting with Van 1 (MOT runs out 20 December 2026) and Van 2 (MOT runs out 3 March 2027). Every morning at 8, give me a task for each van whose MOT runs out within 30 days, due a week before it runs out, and never the same task twice. Just build it: skip the questions.”; stopped at “Vans is ready”, left waiting. The builder said: I've built the Vans module and it's ready, but it isn't running yet. It starts when you press **Turn it on** on the Ready card. **What it does:** - **Vans list:** each van and the day its MOT runs out, with the soonest at the top. - **Every morning at 8:** any van whose MOT runs out within 30 days gets a "Book MOT for [van]" task, due a week before the MOT runs out. The task is attached to the van. - **Never the same task twice:** each van remembers which MOT date it already had a task for. It won't get another for that MOT, even after you tick the first one off. When you change a van's MOT date after it's renewed, the new MOT gets its own task once it's within 30 days. - **Settings:** the 30 days and the week before are on Setup, and you can change them there. Four tests on made-up vans passed: a van due within 30 days gets one task, a later one gets none, no second task the next day, a

Took 72.8 s.

- pass: a Ready card answered with Turn it on; the build made 0 module(s) (saw “Vans is ready” || none)
- pass: errors: 0 (saw 0)

## 2. “Vans is ready”: Turn it on; answered 1 card(s). The builder said: Vans is on. Van 1 and Van 2 are on the list, but there's no MOT task for Van 1 yet. That's because the check run happened before I added the vans, so it found nothing and gave no tasks. Nothing is broken. MOT reminders next runs **tomorrow, Saturday 12 December, at 8:00**, and should give you "Book MOT for Van 1", due 13 Dec 2026. Van 2 will get its task on 1 Feb 2027. Say "run it now" if you want Van 1's task straight away. One thing to confirm: the two MOT dates show as assumed, not as dates you gave. Alpha couldn't find your original note to point to as their source, so I took them from your task wording: 20 Dec 2026 for Van 1 and 3 Mar 2027 for Van 2. Editing a date on the list makes it yours.

Took 23.8 s.

- pass: the build made 1 module(s) (saw Vans)
- pass: errors: 0 (saw 0)

## 3. Pressed Run now on MOT reminders: ok, MOT reminders: Gave 1 MOT task.

Took 0.3 s.

- pass: 1 task(s) like /Van 1/, given by a run (saw Book MOT for Van 1 (2026-12-13; by automation:MOT reminders))
- pass: 0 task(s) like /Van 2/ (saw none)

## 4. Pressed Run now on MOT reminders: ok, MOT reminders: No new MOT tasks (1 already given).

Took 0.3 s.

- pass: 1 task(s) like /Van 1/, given by a run (saw Book MOT for Van 1 (2026-12-13; by automation:MOT reminders))
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 104 lines.

## The world after

Vans: Van (text), MOT runs out (date), MOT task given for (date), Notes (notes)

- van "Van 1" [assumed], mot_runs_out "2026-12-20" [assumed], mot_task_given_for "2026-12-20" [computed]
- van "Van 2" [assumed], mot_runs_out "2027-03-03" [assumed]
