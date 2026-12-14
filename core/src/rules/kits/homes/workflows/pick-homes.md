---
name: Pick homes
description: Shortlists the two homes that fit best.
trigger: { every: day, at: '07:00' }
touches: [Homes]
steps:
  - name: Pick
    does: Drops a home that misses a must have, and shortlists the two that fit best.
    on: Homes
    runs: { script: scripts/pick/run.js }
    lines: { table: Wish list, headings: [Must have, Better if] }
    outcomes:
      - { name: Must have, does: A home that misses one is out., sets: { Status: Not for us } }
      - { name: Better if, does: 'What counts, the most important first.' }
      - { name: Shortlisted, does: One of the best two., sets: { Status: Shortlisted } }
---
Saves the family reading every home.
