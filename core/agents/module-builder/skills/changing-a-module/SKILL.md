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
  brief of the change: the job, what changes, and how we'll know it works.

## How

- Change only what the change needs. Keep the person's rows, their lines and what they set.
- A change another module reads (a table it reads, a field it relates to) asks first.
- Run its tests again (module, test) and its check (module, check); a changed script is tried
  again before its automation runs.
- Keep NOTES.md current: what changed, and why.
