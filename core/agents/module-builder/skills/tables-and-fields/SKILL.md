---
name: tables-and-fields
description: Tables that hold the work well. The business case first, a table per kind of thing, fields that say what they hold, choices for states, relations between tables, setup tables for what the person decides by.
---
# Tables and fields

Read the guide topics tables and views before you shape them.

## Tables

- The business case first, then the tables that hold it: in a new module's draft both are in
  module.yaml, with each table's lists; in a module that is there, shape.
- One table per kind of thing the work is about (jobs, suppliers, invoices), never one per period
  (no "March invoices") or per person: a date or a relation does that, and a list filters it.
- Never a table that is only a name: if all it would hold is a list of names, it is a choice.
- A table whose rows are people or companies says so, so they meet the firm's own people.
- A setup table holds what the person decides by (criteria, thresholds, terms), one row each,
  for them to change; its rules can be written as text (rules-and-boundaries).

## Fields

- Each field says what it holds in a short about, in the person's words.
- The kind that fits: money with its currency, a date, a number, a choice for a state (with tones
  where a state is good or bad), a relation to another table's row, notes for free text, a file
  where the row carries a document.
- A figure the module filters, sums or decides by is a field. A passing fact about one row (a
  supplier prefers calls) is a memory about that row, not a field.
- Summaries for what a row adds up from its related rows (a supplier's open total).

## Lists

- A list for each way they will look at the rows: the open ones, this week's, by state as a
  board, by date as a calendar. Each with the columns that matter, sorted as they will read it.
