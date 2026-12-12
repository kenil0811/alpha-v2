# Journey mail-kept-on-your-words: 2026-12-12 14:25

A connected mailbox is read when asked, and copied into Alpha only once the person says so

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 20 s, $0.14.


## 1. Connected gmail for owner@example.com, on recorded answers, nothing kept

Took 0.0 s.

- pass: the gmail connection is connected, keeps nothing (saw connected |  | person:u_yj9zg2x48p | left out 0 | keeps )
- pass: rows in Mail: 0 (saw 0)

## 2. Said “Is there anything in my mail about the Harbor deal? One line is enough.
”

Reply (6.2 s): Yes. Priya Shah at Harbor Capital wrote on 13 October about a restoration contractor in St. Louis, and followed up on 15 October with the NDA attached.

Steps: Looked for the right connection; Searched Gmail for “Harbor”.

Spent so far: claude-haiku-5-5: in 1188 (cache read 0), out 17; claude-opus-5-5: in 78806 (cache read 72183), out 243; $0.07.

- pass: the reply matches /Harbor/ (saw Yes. Priya Shah at Harbor Capital wrote on 13 October about a restoration contractor in St. Louis, and followed up on 15 October with the NDA attached.)
- pass: the gmail connection keeps nothing (saw connected |  | person:u_yj9zg2x48p | left out 0 | keeps )
- pass: rows in Mail: 0 (saw 0)

## 3. Said “From now on keep my mail in Alpha, so you don't have to look it up each time.
”

Reply (9.3 s): Your Gmail is now kept in Alpha and updated every 10 minutes, in the Mail table. The first copy is still running.

It covers the last 90 days, and that includes the two Harbor emails from October. Only the basic details are kept: who sent each email, who it went to, the subject and the date. The text of an email is still read from Gmail when it's needed. For anything older than 90 days, I'll search Gmail directly.

You can see or stop it in Settings › Workflows, under Kept in sync.

Steps: Looked for the right connection; Looked at what is kept in sync; Keep Mail in sync.

Spent so far: claude-haiku-5-5: in 1188 (cache read 0), out 17; claude-opus-5-5: in 188962 (cache read 181030), out 776; $0.12.

- pass: the gmail connection keeps Mail (saw connected |  | person:u_yj9zg2x48p | left out 0 | keeps Mail)
- pass: rows in Mail: 6 (saw 6)
- pass: the reply matches /Kept in sync/ (saw Your Gmail is now kept in Alpha and updated every 10 minutes, in the Mail table. The first copy is still running.

It covers the last 90 days, and that includes)

## 4. Said “Actually, stop keeping my mail in Alpha.
”

Reply (4.4 s): Your mail is no longer being copied into Alpha. Any emails already copied are still in the Mail table, and I can clear them if you'd like. From now on, I'll search Gmail directly when you ask about your mail.

Steps: Stop keeping Mail in sync.

Spent so far: claude-haiku-5-5: in 1188 (cache read 0), out 17; claude-opus-5-5: in 245866 (cache read 237329), out 1041; $0.14.

- pass: the gmail connection keeps nothing (saw connected |  | person:u_yj9zg2x48p | left out 0 | keeps )
- pass: rows in Mail: 6 (saw 6)

The journal verifies, rows included: 31 lines.

## The world after

Mail: From (text), From address (email), To (text), Cc (text), Subject (text), Date (date), Labels (text), Thread (text), Message ID (text), Direction (choice), To addresses (text), Cc addresses (text), Attachments (text), Unread (choice), Starred (choice)

- from_table "Priya Shah <priya@harborcapital.example>" [looked_up], from_address "priya@harborcapital.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "Harbor deal: restoration contractor in St. Louis" [looked_up], date "2026-10-13T09:12:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-harbor" [looked_up], message_id "<deal-1@harbor.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "yes" [looked_up]
- from_table "Priya Shah <priya@harborcapital.example>" [looked_up], from_address "priya@harborcapital.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "Re: Harbor deal: NDA attached" [looked_up], date "2026-10-15T16:40:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-harbor" [looked_up], message_id "<deal-2@harbor.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "Harbor NDA.pdf" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "ListingsHub Alerts <alerts@listingshub.example>" [looked_up], from_address "alerts@listingshub.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "3 new listings match your search" [looked_up], date "2026-10-16T06:00:00.000Z" [looked_up], labels "Updates" [looked_up], thread "t-bbs" [looked_up], message_id "<intro@listingshub.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Dana Lee <dana@leecpa.example>" [looked_up], from_address "dana@leecpa.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "June close for Lakeside Builders" [looked_up], date "2026-10-17T11:05:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-cpa" [looked_up], message_id "<cpa@firm.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Marco Ruiz <marco@brokerage.example>" [looked_up], from_address "marco@brokerage.example" [looked_up], to "owner@example.com" [looked_up], cc "Priya Shah <priya@harborcapital.example>" [looked_up], subject "Water damage business, $2.1M revenue" [looked_up], date "2026-10-18T14:22:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-brokerage" [looked_up], message_id "<broker-2@brokerage.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "priya@harborcapital.example" [looked_up], attachments "" [looked_up], unread "yes" [looked_up], starred "no" [looked_up]
- from_table "Restoration Weekly <news@example.org>" [looked_up], from_address "news@example.org" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "This week in restoration" [looked_up], date "2026-10-19T07:00:00.000Z" [looked_up], labels "Promotions" [looked_up], thread "t-news" [looked_up], message_id "<news@example.org>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "yes" [looked_up], starred "no" [looked_up]
