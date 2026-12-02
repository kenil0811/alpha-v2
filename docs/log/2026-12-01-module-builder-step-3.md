# 1 Dec 2026: Module builder redesign, step 3: the builder

The plan's step 3 (calls 7, 9, 10, 11, 12 and 22): a build on New module looks first, asks about the
work, puts a brief on one card, builds and proves it, and leaves it paused until the person turns
it on.

- The builder's instructions are short again (`core/agents/module-builder/AGENT.md`): five stages
  as an order, not a script (understand, brief, build, prove, Ready). Its craft is in ten skills
  beside them: finding the need, researching how it's done, what the module needs, tables and
  fields, tabs pages and charts, automations and agents, rules and boundaries, sources and
  connections, proving it, changing a module. The old playback card ("We'd build X that does A, B
  and C") is gone.
- It holds the map of what a module can have at its session's start (`formatMap()`, made from
  kit-sdk's words), and reads a part's guide topic before it writes that part.
- The `build` tool (`engine/tools/build.ts`, `modules/builds.ts`): brief, always with the module's
  name, the job in the person's words, how we'll know it works and the steps it will build, and
  only where the module has something to say: what it keeps, does by itself, what they'll see,
  what it needs from them, what it asks first, what it found and what it chose. Code lays the card
  out (labelled The brief, answered Build it or in their own words; a newer brief takes the place
  of one waiting). Ready: what was not done first, what was built, every check with passed, failed
  or could not be proven and how, what it needs; code adds what Turn it on switches on and what
  stays paused untried.
- Walls, as rules D16-D18 with their tests (`core/src/rules/builds.test.ts`): nothing of the
  module is made before Build it (shape, keep, the module tool's set, adding or changing rows);
  Ready is refused before the brief and while it leaves a check out; an automation kept in the build
  waits paused until Turn it on, tried or not, and Turn it on switches on each one whose code a try
  has passed (D15). A build Set up Alpha started was agreed there: its brief is kept without a card
  (the regex it was meant to match never matched the words Set up Alpha sends; fixed).
- Build it makes the brief's steps the build task's own (for Alpha, so no agent starts on them),
  named to the builder with their ids to start and tick. The New module page shows them in one
  line, "2 of 5 steps done" with the one under way, opening to all of them; Under way says where
  each build stands (the brief waits for you, building 2 of 5, Ready waits for your Turn it on).
- The step-0 builder journeys lost their `waits: builder step 3` marks.
- Journeys (the six step-0 builder journeys, $11.45 over four rounds): round 1 passed 2 of 6.
  Fixed from it: Ready took its name from the person's first words (now the brief's name); the
  builder repeated the whole brief in its chat message and left what it found off the card (its
  instructions and the build tool now put everything on the card, the message only says it waits);
  two loose journey patterns ("Turn it on" matched a brief that mentioned it; the brief's checks
  were read with its answer beneath them).
- `a-built-reader-waits-for-turn-it-on` brought up to D14 and D18 (it expected the firms to land
  while the module was built): nothing lands in Firms during the build, Turn it on, then a day on,
  the morning run brings the three firms in. Its first run found a real gap: the builder tried the
  reader with a web address handed as the try's input, the try passed, and the morning run, never
  handed one, failed. A try of an automation is now handed only what its own runs are (its file's
  input, a filed document, a row for its button), and refused with words saying where to put what
  it needs (rule D14's words, `modules/trial.ts`). Then it passed.
- Passing: the-builder-looks-it-up (searches carry the kind of work, never the firm; the brief says
  what it found and where), a-built-module-has-a-tab-on-each-row, a-built-module-asks-before-it-emails,
  a-built-reader-waits-for-turn-it-on.
- Not passing, left as they are (no tuning to the journeys, Kenil, 1 Dec): the-builder-briefs-before-
  it-builds, twice: for "keep on top of the jobs my plumbers go out on" the builder asked nothing and
  briefed from how plumbing firms usually work (the brief, steps, Ready and Turn it on all held).
  the-builder-says-what-it-cannot: it now says first that a personal mailbox leaves bank statements
  out and asks where the spending should come from; taking its recommendation (QuickBooks) the
  build waits on that connection, so no brief comes in the journey.
