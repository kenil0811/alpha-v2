# Journey a-built-reader-waits-for-turn-it-on: 2026-12-02 02:11

A reader built on New module is tried on the real site, then waits paused until Turn it on, and runs the next morning

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 167 s, $1.05.


## 1. Served the made-up site journeys/fixtures/sites/firms at http://127.0.0.1:52404

Took 0.0 s.


## 2. Sent “Firms for sale are listed at http://127.0.0.1:52404/list.html. Every morning at 9, bring each one into my list of Firms with its email, so I can see what came up.”; “When a firm drops off the listing, what should happen to it in your Firms list?”: Keep it, marked as no longer listed; “The brief for Firms for sale”: Build it; stopped at “Firms for sale is ready”, left waiting. The builder said: **Firms for sale** is built and tested. It's paused until you press Turn it on on the Ready card. When it's on, it reads every page of the listing at http://127.0.0.1:52404/list.html each morning at 9 and puts each firm in your Firms list with its name, email and a link to its page. In a test run on the real listing it found all three firms there now: Oat Mill, Sugar Co and Egg Farm, each with its email. That test didn't change your list, so Firms stays empty until the first morning run. - **No repeats:** a firm already in your list isn't added again. Each firm is matched by its code on the site (like OAT11), so this still holds if it's renamed. - **Dropped firms:** a firm that leaves the listing stays in your list, marked "No longer listed", as you chose. If it comes back, it shows as listed again. - **Your edits:** an email you've corrected by hand is kept. - **If the site is down or i

Took 143.3 s.

- pass: rows in Firms: 0 (saw 0)
- pass: automations on: 0 (saw 0)
- pass: a Ready card answered with Turn it on; the automations of what it built are paused (saw “Firms for sale is ready” || Morning read of the listing (paused))
- pass: errors: 0 (saw 0)

## 3. “Firms for sale is ready”: Turn it on; answered 1 card(s). The builder said: **Firms for sale** is built and tested. It's paused until you press Turn it on on the Ready card. When it's on, it reads every page of the listing at http://127.0.0.1:52404/list.html each morning at 9 and puts each firm in your Firms list with its name, email and a link to its page. In a test run on the real listing it found all three firms there now: Oat Mill, Sugar Co and Egg Farm, each with its email. That test didn't change your list, so Firms stays empty until the first morning run. - **No repeats:** a firm already in your list isn't added again. Each firm is matched by its code on the site (like OAT11), so this still holds if it's renamed. - **Dropped firms:** a firm that leaves the listing stays in your list, marked "No longer listed", as you chose. If it comes back, it shows as listed again. - **Your edits:** an email you've corrected by hand is kept. - **If the site is down or i

Took 7.9 s.

- pass: automations on: 1 (saw 1)
- pass: the automations of what it built are on (saw Morning read of the listing (on))
- pass: errors: 0 (saw 0)

## 4. The scheduler's tick: Morning read of the listing: Read 2 page(s): 3 firm(s) listed, 0 new, 0 no longer listed.

Took 16.2 s.

- pass: rows in Firms: 3 (saw 3)
- pass: the last run ended ok (saw ok: Morning read of the listing: Read 2 page(s): 3 firm(s) listed, 0 new, 0 no longer listed.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 168 lines.

## The world after

Firms: Name (text), Email (email), Page (link), Code (text), Status (choice), First seen (date), Last seen (date), Notes (notes)

- name "Oat Mill" [looked_up], email "oats@mill.example" [looked_up], page "http://127.0.0.1:52404/firm/OAT11.html" [looked_up], code "OAT11" [looked_up], status "Listed" [looked_up], first_seen "2026-12-02" [looked_up], last_seen "2026-12-02" [looked_up]
- name "Sugar Co" [looked_up], email "hello@sugar.example" [looked_up], page "http://127.0.0.1:52404/firm/SUG12.html" [looked_up], code "SUG12" [looked_up], status "Listed" [looked_up], first_seen "2026-12-02" [looked_up], last_seen "2026-12-02" [looked_up]
- name "Egg Farm" [looked_up], email "eggs@farm.example" [looked_up], page "http://127.0.0.1:52404/firm/EGG21.html" [looked_up], code "EGG21" [looked_up], status "Listed" [looked_up], first_seen "2026-12-02" [looked_up], last_seen "2026-12-02" [looked_up]
