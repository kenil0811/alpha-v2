# Journey a-build-skips-the-questions: 2026-12-11 01:54

A person skips the builder's questions: it builds on its best guess, with no brief card, and Ready says what it assumed

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 157 s, $1.07.


## 1. Sent “Keep track of what is on each of our vans, and tell me every Monday which parts are running low. Just build it: skip the questions.”; stopped at “Van stock is ready”, left waiting. The builder said: Your **Van stock** module is built and tested. It's paused until you press **Turn it on** on the Ready card. **What you get** - **Vans, Parts and Van stock:** each van shows what's on it, how many of its parts are low, and when it was last counted. - **Running low list:** every part at or under its minimum, grouped by van, with how many to top up and a total. - **Every Monday at 7:00:** it marks each part on each van as OK, Low (at or under its minimum) or Out (none left). It works out how many to add to bring each part back to its full level. Then it sends you one message van by van, with Out listed first. It also names any van that hasn't been counted in over 14 days, and any part with no minimum set. **Checks:** all four checks have tests and pass on made-up vans: Low and Out are marked correctly, the report lists low parts by van, a van's own minimum is used before the part's usual o

Took 153.9 s.

- pass: no brief; a Ready card answered with Turn it on; the Ready card says /Assumed/; the build made 0 module(s) (saw none; its cards: “Van stock is ready” (Turn it on) || “Van stock is ready” || Van stock is ready **Assumed, since you skipped the questions** - Who uses it: You, and whoever loads or counts the vans - Where the data is: Typed in, or brought in from a spreadsheet of van counts - What you decide from it: What to top up on which van before the week starts - What working looks like: Every part at or under its minimum is on Monday's list, with how many to top up **What was built || none)
- pass: errors: 0 (saw 0)

## 2. “Van stock is ready”: Turn it on; answered 1 card(s). The builder said: Van stock is on, and the low-stock report first runs on Monday 14 December at 7:00. It ran once when you turned it on, but there are no vans or parts in it yet. So it found nothing, and none of the checks (Low and Out, the top-ups, old counts) could be seen on your own stock yet. Nothing needed fixing. Next, add your vans, parts and what's on each van, either typed in or from a spreadsheet you drop in. Give each part its usual minimum and full level, or it will show as "Not set" in the report.

Took 2.9 s.

- pass: the build made 1 module(s) (saw Van stock)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 118 lines.

## The world after

Vans: Van (text), Registration (text), Driver (person), Parts low (summary), Oldest count (summary)


Parts: Part (text), Part number (text), Unit (text), Usual minimum (number), Usual full level (number), Supplier (text), Unit cost (money), On vans (summary)


Van stock: Item (text), Quantity (number), Minimum (number), Full level (number), Last counted (date), Status (choice), Top up (number), Van (relation), Part (relation)
