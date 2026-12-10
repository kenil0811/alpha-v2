---
name: changing-a-module
description: Changing a module that is already there. Read it whole first, change only what the change needs, keep what is the person's, and prove it again.
---
# Changing a module

## Read it first

Read the module whole (module, read): its business case, tables, files, what it reads and what
reads it, whose it is, and NOTES.md. A kit someone else keeps changes only with its updates, or on
the person's card that asks first.

## The size of the change

- A small change (a field, a list, a choice, a line of its rules) needs no brief: do it, and say
  what changed.
- A change to what the module does (a new reader, a new decision, a new kind of row) gets a short
  brief of the change: the job, what changes, the workflows it adds or changes, and how we'll know
  it works.

## How

- Change only what the change needs. Keep the person's rows, their lines and what they set.
- A change another module reads (a table it reads, a field it relates to) asks first.
- Run its tests again (module, test) and its check (module, check); a changed script is tried
  again before its workflow runs.
- Keep NOTES.md current: what changed, and why.

## Making an older module's work into workflows

A module built before workflows keeps what it does by itself under automations/, one script each,
and none of it runs. Rebuilding it keeps the person's rows and what the module does for them.

1. Read each file under automations/ and its script, and write the job they do together as a flow
   (the workflows-and-agents skill): which are steps of one workflow and in what order, which are
   copies that become rows of a setup table, and which start on their own.
2. Put that on the brief: each workflow drawn, and under what you chose, what became a step of what
   and what became rows. Nothing changes before Build it.
3. Keep the workflows with their scripts, each tried, then the whole. One kept under the name of an
   old automation takes its place, its history with it. Then take the automations folder out of
   the module's own folder: nothing reads it any more.
4. Run the module's tests again: they must pass as they did.
