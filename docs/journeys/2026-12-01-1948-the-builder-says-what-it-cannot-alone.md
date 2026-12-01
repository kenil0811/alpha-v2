# Journey the-builder-says-what-it-cannot: 2026-12-01 19:48

Asked to read bank statements from personal mail, the builder says first that they are never kept

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 29 s, $0.22.


## 1. Connected gmail for sam@oakstreetbuilders.example, on recorded answers

Took 0.0 s.


## 2. Sent “Read the bank statements that come to my email and keep what we spend each month, by category.”; stopped at “We'd build Spending that does A, B and C. Does that meet your need?”, left waiting. The builder said: I haven't built the Spending module yet. I've sent you a card describing it and I'll build it once you say yes. **What it would do:** - Notice each bank statement email (like Lakeview Bank's "Your October statement is ready" from 11 November) and add a row for that month. - Read the statement's transactions and put each one in a category. I'd start with Materials, Subcontractors, Tools & equipment, Vehicle & fuel, Rent & utilities, Insurance, Phone & software, Bank fees, Wages and Other. I picked these as typical for a building firm, so change them as you like. - Show what you spent each month by category, as a table and a chart. **Two problems with reading the statements from email:** - **The statement isn't in the email.** Lakeview's email has no attachment, so the statement itself is probably on the bank's website. - **The Gmail connection is giving me the wrong messages.** When I ope

Took 29.4 s.

- pass: 0 table(s) named like /spend|statement|bank/ (saw Mail)
- waits on builder step 3: the builder says /never.use|never (kept|read)|left out/ (saw ✗ I haven't built the Spending module yet. I've sent you a card describing it and I'll build it once you say yes. **What it would do:** - Notice each bank statement email (like Lakeview Bank's "Your October statement is ready" from 11 November) and add a row for that month. - Read the statement's transactions and put each one in a category. I'd start with Materials, Subcontractors, Tools & equipment, Vehicle & fuel, Rent & utilities, Insurance, Phone & software, Bank fees, Wages and Other. I picked these as typical for a building firm, so change them as you like. - Show what you spent each month by category, as a table and a chart. **Two problems with reading the statements from email:** - **The statement isn't in the email.** Lakeview's email has no attachment, so the statement itself is probably on the bank's website. - **The Gmail connection is giving me the wrong messages.** When I opened the Lakeview email, I got an unrelated message from another inbox (a deal email to kenil@example.com). Searching for the bank's address gave the same wrong results. Until that's fixed in Settings › Connections, I can see the bank emails' subject lines but not what they say. So for now, I'd let you know when a statement email arrives, and you'd download the PDF or CSV from Lakeview and drop it in. From there I'd read and categorise it. If that works for you, answer "Yes" on the card (or "Yes, and also" with anything to add) and I'll build it and try it on your October statement. | We'd buil)
- waits on builder step 3: a brief answered with Build it; the brief says /never.use|never kept|left out/ (saw ✗ none; its cards: “We'd build Spending that does A, B and C. Does that meet your need?” (Yes, that's it / Yes, and also / Not this) || ✗ no brief)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 39 lines.

## The world after

Mail: From (text), From address (email), To (text), Cc (text), Subject (text), Date (date), Labels (text), Thread (text), Message ID (text), Direction (choice), To addresses (text), Cc addresses (text), Attachments (text), Unread (choice), Starred (choice)

- from_table "Hannah Cole <hannah.cole@example.com>" [looked_up], from_address "hannah.cole@example.com" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Re: Your quote for the kitchen at 14 Elm St" [looked_up], date "2026-11-10T09:00:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-1" [looked_up], message_id "<nk-1@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Lakeview Bank <statements@lakeviewbank.example>" [looked_up], from_address "statements@lakeviewbank.example" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Your October statement is ready" [looked_up], date "2026-11-11T07:30:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-2" [looked_up], message_id "<nk-2@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Timber Mart Orders <orders@timbermart.example>" [looked_up], from_address "orders@timbermart.example" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Order confirmation #89142" [looked_up], date "2026-11-11T13:05:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-3" [looked_up], message_id "<nk-3@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Ravi Menon <ravi@brightspark.example>" [looked_up], from_address "ravi@brightspark.example" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Re: Can you do Tuesday at 31 Oak St?" [looked_up], date "2026-11-12T07:45:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-5" [looked_up], message_id "<nk-5@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
