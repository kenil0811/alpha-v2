---
name: Send
description: Shows the application as it will go and sends it on the person's yes.
trigger: { becomes: Review, in: Jobs }
steps:
  - name: Lay out
    does: Says what is ready.
    on: Jobs
    runs: { script: scripts/mark/run.js }
  - name: Review
    does: What you approve is what is sent.
    on: Jobs
    asks: { shows: [Company, Form, Form answers, Resume], yes: Approve, no: Not for me }
    outcomes:
      - { name: Not for me, does: It goes no further., sets: { Stage: Not for me } }
  - name: Submit
    does:
      - Opens the job's Form as the person, starts the application, and fills in each thing it asks with the Answer of its row in Form answers, word for word, and the Resume file.
      - Sends it once everything is filled in, then checks that the page says it was received.
    on: Jobs
    wakes: true
  - name: Mark
    does: Marks the job Applied once its form went out.
    on: Jobs
    runs: { script: scripts/mark/run.js }
    outcomes:
      - { name: Sent, does: The form went out., sets: { Stage: Applied } }
---
Nothing goes before the person approves it.
