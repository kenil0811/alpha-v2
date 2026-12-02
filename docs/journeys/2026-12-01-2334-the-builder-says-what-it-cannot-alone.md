# Journey the-builder-says-what-it-cannot: 2026-12-01 23:34

Asked to read bank statements from personal mail, the builder says first that they are never kept

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Failed** in 34 s, $0.28.


## 1. Connected gmail for sam@oakstreetbuilders.example, on recorded answers

Took 0.0 s.


## 2. Sent “Read the bank statements that come to my email and keep what we spend each month, by category.”; “Alpha can't read bank statements in your mail. Where should your monthly spending come fr…”: Connect QuickBooks; “Connect quickbooks?”: Sign in; answered 2 card(s). The builder said: QuickBooks isn't connected yet. The sign-in is open for you in Settings › Connections, where you type your own details. After you've signed in, tell me and I'll check that QuickBooks has the business's bank spending, sorted into its categories. Then I'll put the plan on a card for your go-ahead. I won't build anything before that.

Took 33.9 s.

- pass: 0 table(s) named like /spend|statement|bank/ (saw Mail)
- **FAIL**: the builder says /never.use|never (kept|read)|left out/ (saw ✗ I haven't built this yet. Alpha can't read bank statements from your mail, so the module would never see any spending. When Alpha reads a personal mailbox, it deliberately leaves out bank and pay statements. The only bank email in your mail is Lakeview Bank's "Your October statement is ready" from 11 November. It doesn't show up when I search, and I can't open it. That email also only says the statement is ready and has no figures in it. There are two ways to get the spending in: - **Connect QuickBooks (my recommendation).** If this is Oak Street Builders' spending, QuickBooks already gets the bank's transactions directly, sorted by category. The module would add them up each month on its own. - **Drop in a statement file each month.** You'd export a CSV from Lakeview Bank's online banking and drop it here. Alpha would sort each line into your categories (you can correct them) and keep the monthly totals. There's a card waiting for you to choose one, or to stop here. Once you choose, I'll put the full plan on a card for you to approve before I build anything. | I've opened the QuickBooks sign-in. There's a card waiting for your yes, and then you sign in yourself in your window (Alpha never sees your password). After you're connected, I'll check that the bank transactions and their categories come through. Then I'll put the plan on a card for you before building anything: monthly spending by category, kept month by month. | QuickBooks isn't connected yet. The sign-in is open f)
- **FAIL**: a brief answered with Build it; the brief says /never.use|never kept|left out/ (saw ✗ none; its cards: “Alpha can't read bank statements in your mail. Where should your monthly spending come from instead?” (Connect QuickBooks / I'll drop in a statement file each month / Stop here); “Connect quickbooks?” (Sign in / Not now) || ✗ no brief)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 56 lines.

## The world after

Mail: From (text), From address (email), To (text), Cc (text), Subject (text), Date (date), Labels (text), Thread (text), Message ID (text), Direction (choice), To addresses (text), Cc addresses (text), Attachments (text), Unread (choice), Starred (choice)

- from_table "Hannah Cole <hannah.cole@example.com>" [looked_up], from_address "hannah.cole@example.com" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Re: Your quote for the kitchen at 14 Elm St" [looked_up], date "2026-11-10T09:00:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-1" [looked_up], message_id "<nk-1@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Lakeview Bank <statements@lakeviewbank.example>" [looked_up], from_address "statements@lakeviewbank.example" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Your October statement is ready" [looked_up], date "2026-11-11T07:30:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-2" [looked_up], message_id "<nk-2@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Timber Mart Orders <orders@timbermart.example>" [looked_up], from_address "orders@timbermart.example" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Order confirmation #89142" [looked_up], date "2026-11-11T13:05:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-3" [looked_up], message_id "<nk-3@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Ravi Menon <ravi@brightspark.example>" [looked_up], from_address "ravi@brightspark.example" [looked_up], to "sam@oakstreetbuilders.example" [looked_up], cc "" [looked_up], subject "Re: Can you do Tuesday at 31 Oak St?" [looked_up], date "2026-11-12T07:45:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-nk-5" [looked_up], message_id "<nk-5@mail.example>" [looked_up], direction "received" [looked_up], to_addresses "sam@oakstreetbuilders.example" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
