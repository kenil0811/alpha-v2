---
name: automations-and-agents
description: What runs by itself. A script where the work is the same every time, the model where words need judging; when it runs; waking an agent only for judgement; trying each before it is kept; paused in a build until Turn it on.
---
# Automations and agents

Read the guide topics workflows and scripts before you write one.

## Script or judgement

- A script where the work is the same every time: reading a site or a mailbox into rows, adding
  up, moving a state on a date. It costs nothing to run and does the same thing each time.
- The model only where words need judging: reading what an email asks, whether a listing fits,
  summing up a document. A script can ask it for that one piece and do the rest itself.
- An automation wakes an agent only for judgement over many things at once, and that agent is the
  Chief of staff unless the person picks another. You never make agents.

## When it runs

- On a clock for a regular reading or a briefing (every morning at 7), on a pattern for a few
  times a day, when a row changes, when a document is filed, or as a button on a row.
- A watch that is cheap to check looks first and wakes only when there is something new.
- What it may touch and send is said in its file, no more than it needs.

## Keep it in order

1. Keep the script (scripts/<name>/run.js), then try it with run on made-up rows shaped like the
   person's: a try runs in a world of its own and leaves nothing in theirs.
2. Keep the workflow (workflows/<name>.md, its steps in order) once its scripts work.
3. In a build it stays paused until the person presses Turn it on. Outside a build, one you keep
   runs only once a try of its code has passed since it last changed.

A run on their real data happens only when they ask for it now in their own words.
