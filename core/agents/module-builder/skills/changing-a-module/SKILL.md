---
name: changing-a-module
description: Changing a module that is already there. Read it whole first, change only what the change needs, keep what is the person's, and prove it again.
---
# Changing a module

## Read it first

Read the module whole (module, read): its business case, tables, files, what it reads and what
reads it, whose it is, and NOTES.md. A managed module takes no change from a build. A kit someone
else keeps takes one: the person's Turn it on is their yes for it, and its keeper is told.

## The size of the change

- A small change (a field, a list, a choice, a line of its rules) needs no brief: do it, and say
  what changed.
- A change to what the module does (a new reader, a new decision, a new kind of row) gets a short
  brief of the change: the job, what changes, the workflows it adds or changes, and how we'll know
  it works.

## How

A change in a build is made on a copy. At Build it the module is copied into the build's draft: its
module.yaml as it is now, its workflows, scripts, pages, tests and notes, never its rows. You
change the copy with your file tools; the module runs as it is until the person's Turn it on brings
the change in.

- Change only what the change needs. A file you leave alone, a table you do not edit and a
  workflow you do not touch stay exactly as they are, and need no new try.
- Their rows are not in the copy, and nothing of theirs is deleted: a field or a table you take
  out of the copy stays in the module with its rows. setup.yaml holds only rows the change adds.
  What must change in rows that are there (a new field filled in, a state moved) you do after
  Turn it on, with the row tools, and Ready says so under what it needs.
- A file someone changed in the module while you built stays as they left it: Turn it on tells
  you which, and if the change is still wanted it is a fix on a copy (the build tool's mend).
- A change another module reads (a table it reads, a field it relates to) asks first.
- Check the whole draft (build, check): its tests run again with yours. A workflow you changed, or
  whose code you changed, is tried again from start to end before Ready.
- Ready says what changes by itself, worked out from the copy; you say what was built and how each
  check was proven.
- Keep NOTES.md current: what changed, and why.

A small change outside a build (the Chief of staff's, or yours in a module's chat) goes through
the doors: shape, keep and module, each checking its piece.

## Making an older module's work into workflows

A module built before workflows keeps what it does by itself under automations/, one script each,
and none of it runs. Rebuilding it keeps the person's rows and what the module does for them.

1. Read each file under automations/ and its script, and write the job they do together as a flow
   (the workflows-and-agents skill): which are steps of one workflow and in what order, which are
   copies that become rows of a setup table, and which start on their own.
2. Put that on the brief: each workflow drawn, and under what you chose, what became a step of what
   and what became rows. Nothing changes before Build it.
3. Write the workflows with their scripts in the draft, each tried, then the whole. One written
   under the name of an old automation takes its place at Turn it on, its history with it. Then
   delete the automations folder from the draft: nothing reads it any more, and the check asks
   for it.
4. Check the draft: its tests must pass as they did.
