---
name: proving-it
description: How each check of the brief is proven before Ready. A test the module keeps on made-up rows, one try on real data, or a look at a page or tab on a real row, and what Ready says about each.
---
# Proving it

Each line of the brief's "How we'll know it works" is a check. Prove each one of three ways, and
put every one on Ready with its result and how.

## A test the module keeps

Where a check can be shown on made-up rows ("an invoice due in 3 days is flagged"), write a test
(tests/<name>.yaml, the guide topic tests) and run it: in a new module's draft with the build
tool's check (test: its name, for one), in a module that is there by keeping it and running it
(module, test). It runs in a world of its own, on the made-up rows the case gives, shaped like the
person's and never copies of them; the rows the module ships are not in a test, so the case gives
every row it needs (a try of a draft does start with them). The model's answers are recorded once and kept in it. It stays with the module
and runs again after every change.

## A try, or a run on real data

- Try each script with run as you write it: made-up rows, the pages it reads, answers for the
  connections it reads. Then try each workflow from start to end: its steps may each work and still
  hand the next one nothing. Nothing of a try is in the person's rows. In a new module's build, a
  page a try read from a site is used again by the build's later tries, so trying a reader on the
  real pages and then the whole workflow reads the site once.
- A check that only their real data can show (that last month's invoices all come in) needs a run
  in their world. A new module has none before Turn it on, which runs it once at once: say it
  could not be proven yet, and why, then look when it is on. In a module that is there, such a run
  happens only when they ask for it now in their own words. Ready is honest about it.

## A look

A check about what they will see ("each supplier shows what it is owed") is proven by looking at
the page or tab drawn on a real row (look), with what the page kit reports it drew. A new module's
page has no real row before Turn it on: the check holds it to the page rules, a test proves the
figures it shows, and look draws it on the made-up rows you give (module, page, rows), in a world
of its own: Ready shows that picture. Look again on a real row once the module is in, and fix what
is wrong.

## On Ready

For each check you name the test that proves it (test: its name), and only a test whose own
expect shows that check: a task given is proven by expect tasks, never by a row saying it was
handed on. Or say why no test on made-up rows can (cannot: only the person's own rows show it, once it is on: Turn it on runs it once at
once). Code runs the draft's tests when you put Ready and writes each result on the card, so
passed is the test's word, never yours. A test that fails is said first on the card and does not
stop them turning it on, but Ready hands over a module that works: fix what fails and check again
before Ready; only what you truly cannot fix stays failing, said with why under what was not done.
What Turn it on will do is never "not done": code says it.
