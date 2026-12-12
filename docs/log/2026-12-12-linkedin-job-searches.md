# 12 December 2026: LinkedIn job searches, read through the person's own Chrome

Week 2, step 4, on Kenil's yes (the write-up of 11 Dec and his calls 9, 10 and 11). A module's
workflow can read the job searches a person made on LinkedIn, and the postings it needs, as that
person, in the Chrome they signed in to themselves. Nothing is written to LinkedIn.

- **Two reads on the LinkedIn connector** (`connectors-extra/linkedin/src/jobs.ts`, 1.3.0): `jobs`
  (a search's address, and the jobs already kept) gives the new ones, the newest first; `posting`
  (a job's address) gives its description, pay and place. A workflow's script calls them with
  `alpha.connections.read`, as it reads mail; the connector keeps no job.
- **A day's reading is held by the connector, not by whoever asks**: the first 50 jobs of each
  search (call 9), 100 postings across all searches (call 10, his number), the same jobs again if a
  run is repeated. One check page ends LinkedIn for the day, the connections read too.
- **A check page is told by its address** as well as its words: LinkedIn sends a doubted reader to
  `/checkpoint/`, whose words change with the language (`refuseTurnedAway` in the browser).
- **A page it could not read is said**, never given as an empty search.
- **Call 11, the server's Alpha and the Mac's Chrome.** It reaches it: a connection read as its
  person drives the site's Chrome on their computer, through Alpha Bridge. One gap was found: the
  connection's own Sign in looked only for Chrome where Alpha runs, so on a server it refused. It
  now opens on the person's computer, as a site's does. And such a connection is its person's alone
  (rule B1): another's script is refused, naming the computer.
- **His first sign-in on the server's Alpha** (12:44) worked, and the connection never heard of it:
  Alpha Bridge connected again while he was signing in (its newer connection takes over), and the
  sign-in waited on the older one. The sign-in now finishes on the newer connection; and a site
  signed in to by any way (the connection, Sites, a run's card) has the connection that waited for
  it read at once, a missed one when the computer is next back (`readSignedIn`).
- Tests on made-up pages: cards, postings, the caps, the stop at a known job, the check page, and a
  connection read through a paired computer.
- **LaTeX, tried for week 4.** A script in the workflow sandbox ran tectonic 0.17 on a made-up resume
  and made its PDF in 0.4 s, once the packages that resume uses were in the module's own folder
  (42 MB, fetched outside the sandbox). As it is, it fails: a script may not read tectonic's folder
  in the person's home, and has no network to fetch packages with; a font missing from the folder
  fails it too. A server has no LaTeX engine at all. So week 4 needs a way for a module to name a
  tool it uses, with Alpha putting the tool and its packages in place, outside the sandbox.
- Not yet seen on LinkedIn's real pages: the reads are written to what its pages are known to say,
  and are checked on one real search and one posting once Kenil has signed in.

## The Chief of staff stopped answering (12:49, his server's Alpha)

- **What happened.** Asked to bring in his LinkedIn connections, the Chief of staff started a
  background agent. He pressed Stop; the background work ended, and from then on nothing he said
  was answered ("STOP", "what happened", "hi").
- **Why.** A background agent's steps made the desk busy, as a turn of its own, until the model
  replied. Stop ended the background work, and with no reply under way none came, so the desk
  waited for ever with his words queued behind. The same wait held back anything said while
  background work ran.
- **Now** (`desk.ts`): what a person says goes in beside background work, and a Stop the model gives
  no word on within three seconds ends the turn as Stopped and starts the session again at the next
  words. The agent may stop its own background work (`TaskStop`) when told in words. Two desk tests
  hold both.

## An added connector after an update (12:58, his server's Alpha)

- A server left LinkedIn out at its next start: the start's list still held the rule from before the
  Bridge, that nothing signed in through Chrome runs on a server, while adding it skipped that rule.
  A connector read as its person is offered there now (`offeredHere`), and an added connector starts
  with the running version's own SDK, not the folder of the version that added it, which a later
  update removes.
