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

## A list is rows

Several of the same kind of thing (three inboxes, twenty suppliers' price pages, an export from
each branch) are rows of a setup table, and one step reads that table (reads). Its script runs
once for each row that is on. The person adds one by adding a row, and one that fails does not
stop the others. A row that cannot be done fails, with why: its script throws for that row, so
the run names it ("11 of 12 done. The Leeds branch failed: its export was empty") and carries on
with the rest. Never catch it into a field of your own while the run says every row was done.
A source that fails while you build still ships switched on: each run names it until it answers
again. Switched off, it would never be read and nobody would hear of it.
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
