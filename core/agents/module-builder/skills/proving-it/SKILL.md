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

## On real data, before Ready and after Turn it on

- Before Ready, read a few real items of each source the module reads outside Alpha (each site in
  its network, each connection in its uses): open them (WebFetch, browse, or the connection's own
  tool), run your reading on what they hold, and compare what it made of each with the page itself.
  A company, a title, a pay or a place your reader took from a menu, an advert or a notice is the
  usual fault: fix the reader, not the rows. Ready says, for each source, what you compared (real:
  compared) or why you could not open it here (real: cannot, such as a sign-in only the person
  has); code takes compared only where this build's own calls reached it, and the card says which
  were not checked on real data.
- After Turn it on, a few of the rows its first runs read off pages are put to you, each with its
  page, and the build does not end until you have opened each page and said with the build tool's
  compared what does not match, or why a page could not be opened. A value read wrong is fixed on a
  copy (mend), never by hand on the row. Where its first run read nothing (a sign-in missing, a
  source that failed), say in a line what it waits on: you are woken to compare once rows come in.
- From then on Alpha looks over what every run reads off pages itself: a value that does not look
  like what its field holds is marked on its row, with why, and the row stays where it is until the
  person settles it. Write a reader that gives each field only what it holds, and leaves a field
  empty sooner than fill it with whatever is nearby.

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
