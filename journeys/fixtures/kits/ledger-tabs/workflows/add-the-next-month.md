---
name: Add the next month
description: Adds a client's next month to Months, its figures copied from their last month.
trigger: { row: Clients, button: Add the next month }
steps:
  - name: Add the next month
    does: Adds a client's next month to Months, its figures copied from their last month.
    runs: { script: scripts/next-month/run.js }
touches: [Months]
---
Pressed on a client, adds the month after their last one, with the same figures, so the books can
be filled in from there. Made up, for the tabs journeys.
