---
name: proving-it
description: How each check of the brief is proven before Ready. A test the module keeps on made-up rows, one try on real data, or a look at a page or tab on a real row, and what Ready says about each.
---
# Proving it

Each line of the brief's "How we'll know it works" is a check. Prove each one of three ways, and
put every one on Ready with its result and how.

## A test the module keeps

Where a check can be shown on made-up rows ("an invoice due in 3 days is flagged"), keep a test
(tests/<name>.yaml, the guide topic tests) and run it (module, test). It runs in a world of its
own, on made-up rows shaped like the person's, never copies of them; the model's answers are
recorded once and kept in it. It stays with the module and runs again after every change.

## A try, or a run on real data

- Try each script with run before you keep it: made-up rows, the pages it reads, answers for the
  connections it reads. Then try each workflow from start to end: its steps may each work and still
  hand the next one nothing. Nothing of a try is in the person's rows.
- A check that only their real data can show (that last month's invoices all come in) needs a run
  in their world, which happens only when they ask for it now in their own words. Otherwise say it
  could not be proven yet, and why: Ready is honest about it.

## A look

A check about what they will see ("each supplier shows what it is owed") is proven by looking at
the page or tab drawn on a real row (look), with what the page kit reports it drew.

## On Ready

Each check: passed (a test on made-up rows proves what the module does), cannot prove (only the
person's own rows show it, once it is on: Turn it on runs it once at once), or failed. Ready hands
over a module that works: fix what fails and prove it again before Ready; only what you truly
cannot fix stays failed, said with why under what was not done. What Turn it on will do is never
"not done": code says it.
