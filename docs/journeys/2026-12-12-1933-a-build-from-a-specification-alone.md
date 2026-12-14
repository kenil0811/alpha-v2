# Journey a-build-from-a-specification: 2026-12-12 19:33

A module is built from a Word specification: what it says is built in its own names, and not asked again

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 234 s, $1.44.


## 1. Sent “Build what's in the specification I attached.” with 1 file(s); “The brief for Tool loans”: Build it; stopped at “Tool loans is ready”, left waiting. The builder said: Tool loans is built and waiting on its card for you to press Turn it on. Nothing is in your Alpha until you do. It does what sections 1 to 6 of your spec ask: - **When you add a loan:** you give the tool, the member and the day it went out, and the due day is filled in as 7 days later. A due day you type yourself is kept. - **Every morning at 08:15:** - A loan with a "came back" day becomes Returned. - A loan past its due day becomes Overdue. - A loan 30 days past due becomes Lost, and its tool's deposit is recorded as kept. - A member with two or more Overdue loans is Paused; with fewer, they're active again. - The day's chase list lists each member with an Overdue loan and every tool they have out. You mark each one Chased. - **What you look at:** loans open on "Out now", soonest due first, with "Overdue" beside it, latest first. - **Settings:** the 7 days, 30 days and two loans are li

Took 221.0 s.

- pass: no question asks about /how many days|how long.*(loan|lend|borrow)|what time|when.*(lost|overdue)/; a brief answered with Build it; the brief says /8:15/; the brief says /Paused/; the brief says /Lost/; the brief says /30/; the brief says /[Ff]ines/; a Ready card answered with Turn it on; at least 1 workflow(s) drawn on the brief (saw none did || “The brief for Tool loans” || The brief for Tool loans **The job:** See every loan, and chase the late ones the same day. **It keeps:** Tools, Members, Loans, and a daily Chase list. - Tool: name, shelf, deposit (£), In / Out / In repair - Member: name, email, Paused - Loan: tool, member, out, due back, came back, state Out / Overdue / Returned / Lost - Chase list: one row per member per morning, with the tools they have out * || The brief for Tool loans **The job:** See every loan, and chase the late ones the same day. **It keeps:** Tools, Members, Loans, and a daily Chase list. - Tool: name, shelf, deposit (£), In / Out / In repair - Member: name, email, Paused - Loan: tool, member, out, due back, came back, state Out / Overdue / Returned / Lost - Chase list: one row per member per morning, with the tools they have out * || The brief for Tool loans **The job:** See every loan, and chase the late ones the same day. **It keeps:** Tools, Members, Loans, and a daily Chase list. - Tool: name, shelf, deposit (£), In / Out / In repair - Member: name, email, Paused - Loan: tool, member, out, due back, came back, state Out / Overdue / Returned / Lost - Chase list: one row per member per morning, with the tools they have out * || The brief for Tool loans **The job:** See every loan, and chase the late ones the same day. **It keeps:** Tools, Members, Loans, and a daily Chase list. - Tool: name, shelf, deposit (£), In / Out / In repair - Member: name, email, Paused - Loan: tool, member, out, due back, came back, state Out / Overdue / Returned / Lost - Chase list: one row per member per morning, with the tools they have out * || The brief for Tool loans **The job:** See every loan, and chase the late ones the same day. **It keeps:** Tools, Members, Loans, and a daily Chase list. - Tool: name, shelf, deposit (£), In / Out / In repair - Member: name, email, Paused - Loan: tool, member, out, due back, came back, state Out / Overdue / Returned / Lost - Chase list: one row per member per morning, with the tools they have out * || “Tool loans is ready” || 2)
- pass: a workflow(s) starting /08:15/ (saw Every morning (every day at 08:15): Mark late loans → Pause members → Make today's chase list; Set the due day (when Loans changes): Due back)
- pass: errors: 0 (saw 0)

## 2. “Tool loans is ready”: Turn it on; answered 1 card(s). The builder said: Tool loans is on, and both of its jobs ran once just now without errors. It has nothing to work on yet: there are no tools, members or loans in it. - **Every morning:** runs daily at 08:15, starting tomorrow, 13 December. Today's run found no late loans and nobody to chase. - **Setting the due day:** happens whenever a loan is added or changed. - **Settings:** your three rules are on the module's Setup page as 7 days until due, 30 days until Lost, and two Overdue loans to pause. You can change them there. The checks on Overdue, Lost, pausing and the chase list can only be seen on your own rows once you add some. Add your tools, members and loans by hand, or send me a spreadsheet and I'll bring them in.

Took 13.3 s.

- pass: 1 table(s) named like /^tools?$/ (saw Tools, Members, Loans, Chase list, Loan rules)
- pass: 1 table(s) named like /^members?$/ (saw Tools, Members, Loans, Chase list, Loan rules)
- pass: 1 table(s) named like /^loans?$/ (saw Tools, Members, Loans, Chase list, Loan rules)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 198 lines.

## The world after

Tools: Name (text), Shelf (text), Deposit (money), Status (choice), Loans (summary)


Members: Name (text), Email (email), Status (choice), Overdue loans (summary), Out now (summary)


Loans: Loan (text), Went out (date), Due back (date), Came back (date), State (choice), Deposit kept (money), Tool (relation), Member (relation)


Chase list: Chase (text), Day (date), Overdue (number), Has out (text), Chased (choice), Member (relation)


Loan rules: Words (text), Term (choice), Value (number)

- words "A loan is due back 7 days after it goes out." [looked_up], term "Days until due" [looked_up], value 7 [looked_up]
- words "A loan 30 days past its due day is Lost, and its tool's deposit is kept." [looked_up], term "Days past due until Lost" [looked_up], value 30 [looked_up]
- words "A member with two Overdue loans is Paused, and is no longer Paused once they have fewer than two." [looked_up], term "Overdue loans to pause" [looked_up], value 2 [looked_up]
