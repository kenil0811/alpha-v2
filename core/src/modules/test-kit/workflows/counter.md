---
name: Counter
trigger: { every: day, at: "07:00" }
steps:
  - name: Counter
    does: Counts the orders each morning.
    runs: { script: scripts/count/run.js }
touches: [Orders]
---
Counts the orders each morning.
