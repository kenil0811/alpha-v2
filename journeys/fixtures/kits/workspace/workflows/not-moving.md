---
name: Not moving
description: Marks a feature in Building, or an open issue, that has not changed for seven days.
trigger: { every: day, at: '07:00' }
steps:
  - name: Mark what is not moving
    does: Sets beside each feature and issue what it holds now against what it held when last looked at, and marks Not moving those in Building or open that have not changed for seven days. No model.
    runs: { script: scripts/not-moving/run.js }
touches: [Features, Issues]
budget: { minutes: 5, runs: 4 }
---
Marks what has stopped moving, so it shows on the board and in the issues.
