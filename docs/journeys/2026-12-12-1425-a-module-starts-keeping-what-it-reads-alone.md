# Journey a-module-starts-keeping-what-it-reads: 2026-12-12 14:25

A module built on mail that is not kept in Alpha says on Ready that it starts keeping it, and does at Turn it on

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 161 s, $1.15.


## 1. Connected gmail for owner@example.com, on recorded answers, nothing kept

Took 0.0 s.


## 2. Sent “Keep a list of every email I get from Harbor Capital (harborcapital.example): who sent it, the subject and the day it came. Add each new one as it comes in.”; “The brief for Harbor Capital emails”: Build it; stopped at “Harbor Capital emails is ready”, left waiting. The builder said: Your **Harbor Capital emails** module is built, and it's not on yet: it waits for you to press Turn it on, on the Ready card. **What you'll get:** - **The list:** every email from anyone at harborcapital.example, newest first, showing who sent it, their address, the subject and the day it came. Each row links to the email itself. - **New emails:** each time new mail comes into Alpha, any Harbor email is added to the list once. Emails you sent, and senders at look-alike addresses, are left out. - **The address:** it starts with harborcapital.example under Harbor addresses on Setup, and you can change it or add more there. **What happens when you turn it on:** Alpha starts keeping the sender, subject and date of your Gmail for the last 90 days. The two Harbor emails from Priya Shah (13 and 15 Oct) should land on the list on the first run. **What it won't catch:** Harbor emails older than 9

Took 150.2 s.

- pass: a Ready card answered with Turn it on; the Ready card says /Starts keeping/; the Ready card says /Mail from Gmail/; the build made 0 module(s) (saw “Harbor Capital emails is ready” || Harbor Capital emails is ready **What was built** - A Harbor Capital emails list, newest first: sender, address, subject, day received, and a link to the email - Harbor addresses on Setup, starting with harborcapital.example, so you can add or change the domain - Add Harbor emails: runs each time new mail is kept, and adds each Harbor email once **How we know it works** - ✓ An email from someone a || Harbor Capital emails is ready **What was built** - A Harbor Capital emails list, newest first: sender, address, subject, day received, and a link to the email - Harbor addresses on Setup, starting with harborcapital.example, so you can add or change the domain - Add Harbor emails: runs each time new mail is kept, and adds each Harbor email once **How we know it works** - ✓ An email from someone a || none)
- pass: the gmail connection keeps nothing (saw connected |  | person:u_3rj30p1g48 | left out 0 | keeps )
- pass: rows in Mail: 0 (saw 0)
- pass: errors: 0 (saw 0)

## 3. “Harbor Capital emails is ready”: Turn it on; answered 1 card(s). The builder said: Your Harbor Capital emails list is on and working: both of Priya Shah's emails are on it, with her name and address, the subject and the day each came. - **On the list:** "Harbor deal: restoration contractor in St. Louis" (13 Oct) and "Re: Harbor deal: NDA attached" (15 Oct). Each links to the email itself. - **Left out:** the other four emails in your mail. That includes Marco Ruiz's "Water damage business, $2.1M revenue", where Priya is only copied in, because the list counts emails sent from Harbor Capital. If you'd like ones that only copy Harbor in to count too, say so and I'll change it. - **No duplicates:** each email is on the list once. Your mail now comes into Alpha every 10 minutes, and any new Harbor email is added within that time. Settings › Workflows lists this under Kept in sync.

Took 11.2 s.

- pass: the build made 1 module(s) (saw Harbor Capital emails)
- pass: the gmail connection keeps Mail (saw connected |  | person:u_3rj30p1g48 | left out 0 | keeps Mail)
- pass: rows in Mail: 6 (saw 6)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 163 lines.

## The world after

Mail: From (text), From address (email), To (text), Cc (text), Subject (text), Date (date), Labels (text), Thread (text), Message ID (text), Direction (choice), To addresses (text), Cc addresses (text), Attachments (text), Unread (choice), Starred (choice)

- from_table "Priya Shah <priya@harborcapital.example>" [looked_up], from_address "priya@harborcapital.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "Harbor deal: restoration contractor in St. Louis" [looked_up], date "2026-10-13T09:12:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-harbor" [looked_up], message_id "<deal-1@harbor.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "yes" [looked_up]
- from_table "Priya Shah <priya@harborcapital.example>" [looked_up], from_address "priya@harborcapital.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "Re: Harbor deal: NDA attached" [looked_up], date "2026-10-15T16:40:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-harbor" [looked_up], message_id "<deal-2@harbor.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "Harbor NDA.pdf" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "ListingsHub Alerts <alerts@listingshub.example>" [looked_up], from_address "alerts@listingshub.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "3 new listings match your search" [looked_up], date "2026-10-16T06:00:00.000Z" [looked_up], labels "Updates" [looked_up], thread "t-bbs" [looked_up], message_id "<intro@listingshub.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Dana Lee <dana@leecpa.example>" [looked_up], from_address "dana@leecpa.example" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "June close for Lakeside Builders" [looked_up], date "2026-10-17T11:05:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-cpa" [looked_up], message_id "<cpa@firm.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "no" [looked_up], starred "no" [looked_up]
- from_table "Marco Ruiz <marco@brokerage.example>" [looked_up], from_address "marco@brokerage.example" [looked_up], to "owner@example.com" [looked_up], cc "Priya Shah <priya@harborcapital.example>" [looked_up], subject "Water damage business, $2.1M revenue" [looked_up], date "2026-10-18T14:22:00.000Z" [looked_up], labels "Inbox" [looked_up], thread "t-brokerage" [looked_up], message_id "<broker-2@brokerage.example>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "priya@harborcapital.example" [looked_up], attachments "" [looked_up], unread "yes" [looked_up], starred "no" [looked_up]
- from_table "Restoration Weekly <news@example.org>" [looked_up], from_address "news@example.org" [looked_up], to "owner@example.com" [looked_up], cc "" [looked_up], subject "This week in restoration" [looked_up], date "2026-10-19T07:00:00.000Z" [looked_up], labels "Promotions" [looked_up], thread "t-news" [looked_up], message_id "<news@example.org>" [looked_up], direction "received" [looked_up], to_addresses "owner@example.com" [looked_up], cc_addresses "" [looked_up], attachments "" [looked_up], unread "yes" [looked_up], starred "no" [looked_up]

Harbor Capital emails: Subject (text), From (text), From address (email), Received (date), Message ID (text), Email (relation)

- subject "Harbor deal: restoration contractor in St. Louis" [looked_up], from_table "Priya Shah <priya@harborcapital.example>" [looked_up], from_address "priya@harborcapital.example" [looked_up], received "2026-10-13T09:12:00.000Z" [looked_up], message_id "<deal-1@harbor.example>" [looked_up], email "r_v89qse13fv" [looked_up]
- subject "Re: Harbor deal: NDA attached" [looked_up], from_table "Priya Shah <priya@harborcapital.example>" [looked_up], from_address "priya@harborcapital.example" [looked_up], received "2026-10-15T16:40:00.000Z" [looked_up], message_id "<deal-2@harbor.example>" [looked_up], email "r_48st3b5swb" [looked_up]

Harbor addresses: Domain (text)

- domain "harborcapital.example" [looked_up]
