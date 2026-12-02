# Journey a-built-reader-waits-for-turn-it-on: 2026-12-02 13:04

A reader built on New module is tried on the real site, then waits paused until Turn it on, and runs the next morning

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 289 s, $1.35.


## 1. Served the made-up site journeys/fixtures/sites/firms at http://127.0.0.1:52721

Took 0.0 s.


## 2. Sent “Firms for sale are listed at http://127.0.0.1:52721/list.html. Every morning at 9, bring each one into my list of Firms with its email, so I can see what came up.”; “When a firm drops off the listing, what should happen to it in your Firms list?”: Keep it, marked as no longer listed; “The brief for Firms for sale”: Build it; stopped at “Firms for sale is ready”, left waiting. The builder said: **Firms for sale** is built and tested. It stays off until you press Turn it on on the card. That reads the listing once straight away, then again every morning at 9. - **Your Firms list:** shows each firm's name, email, whether it's still listed, when it was first and last seen, and its link. Newest firms are at the top. - **Each morning at 9:** it reads every page of the listing and adds any new firm. - A firm already in your list is never added twice. - A firm that drops off the listing stays in your list, marked No longer listed. - Anything you edit on a firm, like its email, is kept. - **If the site is down or shows nothing:** that morning's read stops without marking any firm as gone. **How it was checked:** - **The live listing:** a trial read of both pages brought in Oat Mill, Sugar Co and Egg Farm, each with its email. It went into a scratch copy, so your list is still empty. - 

Took 190.7 s.

- pass: rows in Firms: 0 (saw 0)
- pass: automations on: 0 (saw 0)
- pass: a Ready card answered with Turn it on; the automations of what it built are paused (saw “Firms for sale is ready” || Read the listing each morning (paused))
- pass: errors: 0 (saw 0)

## 3. “Firms for sale is ready”: Turn it on; answered 1 card(s). The builder said: The first run failed, so your Firms list is still empty. I've fixed the cause, and the module is now on and next reads the listing tomorrow, 3 December, at 9:00. **Why it failed:** the listing address was kept as a setting, and it never reached the morning read. My earlier test passed only because it supplied the address itself. **The fix:** the morning read now carries the listing address itself, and the test uses that same address, so this would now show up as a failure. Both the test and a trial run of the morning read now pass. The trial brought in Oat Mill, Sugar Co and Egg Farm with their emails, but trials don't go into your list. Because I moved the address there, it is no longer a setting on the module's Setup page, so tell me if it ever changes. None of the plan's checks could be seen on your real list yet, because it has no firms in it. If you'd like it filled now rather than 

Took 61.5 s.

- pass: automations on: 1 (saw 1)
- pass: the automations of what it built are on (saw Read the listing each morning (on))
- pass: errors: 0 (saw 0)

## 4. The scheduler's tick: Read the listing each morning: Read 3 firm(s) from the listing: 3 new, 0 no longer listed.

Took 37.1 s.

- pass: rows in Firms: 3 (saw 3)
- pass: the last run ended ok (saw ok: Read the listing each morning: Read 3 firm(s) from the listing: 3 new, 0 no longer listed.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 172 lines.

## The world after

Firms: Name (text), Email (email), Code (text), Link (link), First seen (date), Last seen (date), Status (choice), Notes (notes)

- name "Oat Mill" [looked_up], email "oats@mill.example" [looked_up], code "OAT11" [looked_up], link "http://127.0.0.1:52721/firm/OAT11.html" [looked_up], first_seen "2026-12-02" [looked_up], last_seen "2026-12-02" [looked_up], status "Listed" [looked_up]
- name "Sugar Co" [looked_up], email "hello@sugar.example" [looked_up], code "SUG12" [looked_up], link "http://127.0.0.1:52721/firm/SUG12.html" [looked_up], first_seen "2026-12-02" [looked_up], last_seen "2026-12-02" [looked_up], status "Listed" [looked_up]
- name "Egg Farm" [looked_up], email "eggs@farm.example" [looked_up], code "EGG21" [looked_up], link "http://127.0.0.1:52721/firm/EGG21.html" [looked_up], first_seen "2026-12-02" [looked_up], last_seen "2026-12-02" [looked_up], status "Listed" [looked_up]
