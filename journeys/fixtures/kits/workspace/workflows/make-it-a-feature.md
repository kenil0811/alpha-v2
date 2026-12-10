---
name: Make it a feature
description: Makes an agreed proposal a feature in Planned, owned by whoever raised it.
trigger: { row: New modules, button: Make it a feature }
steps:
  - name: Make it a feature
    does: Makes a feature in Planned with the proposal's name, what it would do and who raised it as its owner, and links the proposal to it. Only an agreed proposal, and only once.
    runs: { script: scripts/make-it-a-feature/run.js }
touches: [Features, New modules]
---
Turns an agreed proposal into a feature to plan.
