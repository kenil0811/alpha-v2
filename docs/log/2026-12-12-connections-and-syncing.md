# 12 December 2026: one simple Connections page, and nothing copied until asked

Kenil, after connecting LinkedIn on his server's Alpha: the Connections page was messy, and how an
app is connected (a browser, an app, an API) should not matter to the person. Then, on syncing:
nothing copied by default, nothing about it on Connections; a person asks an agent to keep something;
and what is copied is listed somewhere out of the way, each with a link to the table its rows are in.
Agreed on a drawing (13:56).

- **Nothing is copied by connecting** (rule D22). Each table a connector can fill is a ready-made
  sync, off until someone asks (`connectors/keeping.ts`, `connections.keeps`, migration 25). A person
  tells any agent to keep or stop it (the `sync` tool, held to their own words); presses Keep my
  calendar here over an empty Calendar or Network; or turns on, or imports, a module that reads it,
  whose Ready or pop-up names what starts (`modules/starts-keeping.ts`), the first copy made before
  its first run. A connection made before today keeps what it kept; Set up Alpha keeps from the
  start, being there to get to know the person; a folder and the sites a person visits, which can
  only be copied, are kept once switched on.
- **A connection is of use without copying**: Google's and Outlook's calendar and contacts can be read
  as they are now (`events`, `find`), as mail could.
- **Settings › Workflows, Kept in sync**: each copy with its app and account, the table it is in with
  its count, opening it, how often, when it last copied and its switch. A module's workflow that only
  copies from a connection says so (`copies:`) and is listed there too.
- **Connections** (ui-rules L29): one list of what is connected, one of what could be, one pop-up with
  the same steps for all: what Alpha will be able to reach, signing in, done. The person's computer is
  one connection with its switches. Your computers, Sites, Sign-in apps and the account lines are no
  longer sections there; a firm's sign-in app is a step of connecting the first account, and changed
  from its line. Each connector says in its manifest what Alpha can reach and what it never does
  (`can`, `never`).
- **Settings › Alpha, This computer**: the browser for websites, the PDF reader, Chrome and staying
  awake, which were among the connections.
- Found while building: the pop-up held the app as it was when asked for, so LinkedIn still asked for
  a computer after one was connected; it reads the app as it is now. A pop-up with something to fill
  in now has its first field ready to type in.
- Two journeys on made-up mail: `mail-kept-on-your-words` (read live, kept when told, stopped when
  told) and `a-module-starts-keeping-what-it-reads`.
- Left as it was: Set up Alpha's own Connect chapter, with its tiles and account lines.

## After his look (14:42)

- **A click on something connected opens the side panel**, as everything else in Alpha does, in place of
  opening its line; **⋮ is at the right of every line**, with Disconnect last. The same ⋮ is on each
  row of Workflows (Run now, Change this workflow, Its runs in Logs) and of Kept in sync (Sync, Open
  its table), and a right-click on any row with a ⋮ opens it, in every list in the window.
- **Kept in sync lists what the clock copies.** The sites and apps a person uses, read only when
  asked, are not there.
- **Notion asked him to sign in again, though he was signed in.** He had signed in to notion.com on
  his Mac. His agent opened notion.so, another site by name, so on Alpha's own browser, where nobody
  is signed in; that went on to notion.com, and when the agent then opened app.notion.com the tab was
  judged by the address it was on, so it stayed in that wrong browser. A tab is now held to the site
  it was opened for, an address that goes on to a site the person is signed in to says to open that
  site itself, and a sign-in it meets elsewhere asks for that site, not the one asked for
  (`connector-sdk/src/browser.ts`, a test in `browse.test.ts`).

## And again (15:21)

- **The panel gave no details.** His LinkedIn's was blank: the connector on his server was added that
  noon, before one could say what Alpha reaches. One that says nothing now names what it can keep.
  And the panel says more: since when, the modules that use it, and what Alpha did there lately, with
  the agent that did it (`api/connection-about.ts`).
- **A connector added before can be updated.** Adding a newer pack of one that was there deleted the
  old folder and then refused the new as a name taken, so the next start had neither. It now takes the
  old one's place with its connections going on, and one that does not load leaves the old as it was.
- **Kept in sync** has no Kept in column: what is kept opens its table. ⋮ puts that table in the
  sidebar or takes it out.

## And once more (17:18)

- **LinkedIn's panel said it only reads.** It listed what its connector reads and said Alpha never
  posts, messages or applies, which was the connector's own limit: his agents work on LinkedIn in a
  browser as him, as on any site. Every site signed in to, with a connector or without, now says it is
  anything he can do there, as him, and that Alpha asks before it types, posts or sends (rule L2),
  in the panel, the pop-up and Set up Alpha. The words are the window's (`onSite` in
  `connect/apps.ts`), so no connector can say less. LinkedIn's guide, which the Module builder reads,
  says the same.

## What asks, as it stands (17:25)

- **The panel says what he let go.** It said Alpha asks before it types there, which an Always
  undoes. An Always and any boundary about that connection now show under those words, each with its
  switch, and the words say it asks except for those (`concerns` in `api/rule-view.ts`): for a site,
  its Always, his alone; for mail, a module's drafts that go without asking and any boundary on
  sending.
- **An Always read wrongly in Boundaries.** It was worded from what a boundary does, so an agent let
  act on one site read "Alpha may send anything, anywhere in Alpha without asking". What it allowed
  was always only that one thing. It now keeps the words he said Always to, and one for a site is
  said to be his own, never everyone's.
- **What Alpha did there is now Access history**, and names what an agent typed, chose or pressed on
  a site where that asks first, not only the pages it opened. Only from now on: the record kept no
  site on those steps before.
- **LinkedIn's warning is gone**, from its pop-up, its panel and Set up Alpha.
- His agents read his Notion and his LinkedIn posts through his own Chrome at 17:15 and 17:18: the
  Notion fix of the morning holds.

## Boundaries in plain words (17:38)

- **No Never, Ask first or May in front of a line.** On the panel he read "May · Alpha may send to …
  through gmail.send or outlook.send when it works for Kenil without asking", and could not tell what
  the word in front meant. Boundaries now stand in three groups, wherever they show: Alpha never does
  this, Alpha asks you first, Alpha does this without asking. Under its heading a line is only what
  it is about, "Send email to sam@example.com", with its switch; who made it and how often it was
  used moved to its Details. One is moved to another group by asking the Chief of staff, never picked
  on the line (his word, 17:51): the route and its act are gone.
- The panel of something connected has the same headings: what goes there without asking, then what
  asks first ("Send anything else"), so nothing has to say "except as below".
- The sentence a Save card shows is plainer too: email is said as email and an app by its name, never
  by the tools it goes through.

All of the above was pushed the same evening (97fee667) on his "looks good otherwise".

## A boundary changed by asking, and its Details (17:51)

- **Asked in a chat, the Chief of staff changes the boundary that is there.** With the choice gone
  from ⋮, asking is the way, and it did not work: told to ask first about an address it could email
  freely, it wrote a second boundary beside the first (the journey `a-boundary-changed-by-asking`,
  failed at 17:53). It sees boundaries only by their words, so it now names one by them, and code
  finds one about the same thing when it names none (`Rules.changes`, `sameThing`); the Save card
  says which it takes the place of. What was let go with Always is listed to it too, so asking takes
  that back as well, and an Ask first on a site now holds over an Always there (rule K1).
- **A boundary's Details** is a panel in the same parts as a connection's: what it is about, its
  switch and ⋮, what he said, then where it holds, who made it and how often it was used. It was a
  large serif sentence over a box his own words ran out of.

Pushed the same evening on his "ok looks good" (18:16).
