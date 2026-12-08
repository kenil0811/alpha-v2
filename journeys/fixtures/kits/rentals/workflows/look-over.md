---
name: Look over
description: Finds the cheap listings and has them looked over.
trigger: { every: day, at: "07:00" }
steps:
  - name: Cheap ones
    does: Counts the listings under the ceiling.
    runs: { script: scripts/cheap/run.js }
  - name: Look over
    does: Looks the cheap ones over.
    wakes: true
touches: [Rental listings, Rental sources]
---
Finds the cheap listings and has them looked over.
