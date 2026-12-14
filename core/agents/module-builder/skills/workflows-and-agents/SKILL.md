---
name: workflows-and-agents
description: What runs by itself. The work as a few workflows, each its steps in order; a list of the same kind of thing as rows one step reads; a script where the work is the same every time, the model where words need judging; trying each step, then the whole.
---
# Workflows and agents

Read the guide topics workflows and scripts before you write one.

## See the flow first

Write the job as a person would tell it: what starts it, what happens next, what each stage leaves
behind. Each run of stages from one start is a workflow, and each stage a step of it: as many as
the work has.

- Stages that follow each other in one run are steps of one workflow, never workflows at staggered
  times. "Every Friday, gather the week's invoices, check each against its order, chase the ones
  that are late" is one workflow of three steps.
- Each stage the person would name is a step of its own, even where one script could do two of
  them: a step is what they see, read the result of, change and run again from.
- Work that starts on its own is its own workflow. "When an invoice is disputed, gather what we
  hold on it" begins when a row becomes Disputed, so one the person marks by hand takes the same
  path.
- Where one leaves off, the next picks up by a state on the row, never by running the same steps
  again.
- Work that moves things through stages (jobs to apply for, deals, orders) is usually three
  workflows. One reads and narrows, on a schedule: read the sources, drop what plainly does not fit,
  rank and shortlist. One for each hand-off, starting when a row becomes its state (a job becomes
  Shortlisted): every step of that piece of work in order, the person's own look among them, to
  what it does once they approve. And one that watches for what comes back (replies, every few
  hours), moving each row on. A look of the person's is a step of the workflow it belongs to, never
  a workflow of its own, and a stage they would not name is no workflow at all.
- The person's look is a step that asks (asks): each row waits on a card of its own with the fields
  they decide by, as long as they like, while the workflow takes up others. Approve takes that row
  on through the steps after it, so what is sent or cannot be undone always comes after one. Give it
  change, the step that made what they look at, so their own words have it made again, and no, an
  outcome, where they may turn the row down. The script of that step reads their words in
  alpha.input.change, and says in the field what it did with them; the steps after read the row
  they said yes to in alpha.input.approved, a list of that one row.
- What only the person knows is a step that asks a question (asks with fills): a row a question in a
  setup table, the things that wait on it in a relation, their answer in the field fills names. One
  row is asked once, however many wait on it, so match a new question to the ones already there
  before adding a row, and keep the answer where the next run looks first.
- A form on a site that will be filled in later is read first (reads_form): its agent goes through it
  with what is known and sends nothing, and each thing it asks becomes a row of a table that is part
  of the one it is for (the question, the answer, the choices it offers, what the form takes there
  and what it says of it). The step that asks then shows those rows, the person types over any, and
  the agent's step after it sends them. Never let an answer be guessed: one nothing holds is left
  empty and asked, and so is one the form would not take (words where it wants a number). Answers
  that are the same every time are a setup table of their own (the tab's defaults), which the
  person adds to from any form.
- Where a row's work is done on the row (an application, a claim), its table opens as a page (opens:
  page) with tabs Alpha draws (a tab's draws): the document with a box to ask for a change, the
  answers with the yes at the foot, the messages with the notes beside. Where they go through every
  row the same way, its page is a flow (flow on the table): a brief to read first, the document, the
  questions, send. Its stage follows the work
  (auto on the field), so the person never sets it: what they do decide is a move of the row (moves:
  Skip, Mark as applied), one press, and the table opens by whose turn each row is (turns on the
  table, a view of kind turns), never on a board they cannot drag. What the workflow cannot do has a stage of its own with why in
  a few words, never a task somewhere else.
- A document made for each row from one of theirs (a resume for a job, a letter for a client): keep
  their text whole on Setup, as it is, LaTeX too. alpha.words rewrites only the lines that may
  change, and code puts them back in place, so its design, its names, dates and figures stay theirs:
  by itself it reorders and rewords, and adds nothing they did not write. What they ask for in their
  own words is theirs, so it goes in; say what is different by reading the two versions, never by
  what was asked, and say when nothing is. alpha.documents.make turns the LaTeX
  into a PDF on the row, as a kind of document its table takes, and the step that asks shows that
  kind. Try it on their real text once: a fault in LaTeX says its line.
- A state a step's outcome sets (sets) moves the person's own on, only forward in its field's
  choices: marked Shortlisted by hand, a job still becomes Applied when the step that applies says
  so. Never a button or a field for the person to tell the workflow what it can set itself.

## A list is rows

Several of the same kind of thing (three inboxes, twenty suppliers' price pages, an export from
each branch) are rows of a setup table, and one step reads that table (reads). Its script runs
once for each row that is on. The person adds one by adding a row, and one that fails does not
stop the others. A row that cannot be done fails, with why: its script throws for that row, so
the run names it ("11 of 12 done. The Leeds branch failed: its export was empty") and carries on
with the rest. Never catch it into a field of your own while the run says every row was done.
A source that fails while you build still ships switched on: each run names it until it answers
again. Switched off, it would never be read and nobody would hear of it.
Such a list holds only what to read and what to look for there, with its switch: never a column
for what a run gave (when it was last read, what came back, whether it worked). Each row's result
is kept on the run, and Alpha shows it on the row by itself, a failed one marked with why.
Where only some of the rows are read through a connection (LinkedIn among public sites), that
connection goes under some_rows in the workflow's needs, never under connectors: while it is not
connected those rows fail, saying so, and the rest are read. A test with no connection proves it.
Where two need reading differently, the row says which kind it is and the one script has a reader
for each kind. A step, a script or a workflow each is refused.

## Script or judgement

- A script where the work is the same every time: reading a site or a mailbox into rows, adding
  up, moving a state on a date. It costs nothing to run and does the same thing each time.
- The model only where words need judging: reading what an email asks, whether a listing fits,
  summing up a document. A script can ask it for that one piece and do the rest itself.
- A step wakes an agent only for judgement over many things at once, and that agent is the Chief
  of staff unless the person picks another. You never make agents.
- A task for the person (look at this release, chase that invoice) is the script's own
  alpha.tasks.add, on the row it is about, never an agent woken to add it: it costs nothing, the
  same task is never given twice, and a test proves it (expect tasks).

## What a step says

- What it does, in a sentence or two as the person would say it, and what it leaves on the row.
- Where it decides something about each row (a fit, a score, a team), each way a row can go is one
  of its outcomes, with the lines it decides by under it.
- What a workflow may touch and send is in its file, no more than it needs.

## Keep it in order

1. Write each step's script (scripts/<name>/run.js; in a module that is there, keep it), then try
   it with run on made-up rows shaped like the person's: a try runs in a world of its own and
   leaves nothing in theirs. A new module's try starts with the rows its draft ships (its sources,
   its lines), so with no rows of yours it runs on what the module will start with; give rows for
   a table and the try holds yours alone there, to prove one case.
2. Write the workflow (workflows/<name>.md, its steps in order) once its scripts work.
3. Try the whole workflow from start to end: run with its name, on made-up rows its first step
   finds. Read what it left and see that each step handed the next what it needed. One that starts
   on a state is tried on a made-up row in that state. In a new module's build, try it once more
   with no rows for its sources and lines, on what the module ships: that is the run their Turn it
   on starts, and what fails there fails in front of them.
4. Nothing of a new module runs until the person presses Turn it on, which puts it in and
   switches on each workflow tried from start to end. In a change to a module that is there, a
   workflow you keep stays paused until then. Outside a build, one you keep runs only once a try
   of its code has passed since it last changed.

A run on their real data happens only when they ask for it now in their own words.
