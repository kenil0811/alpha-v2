---
name: Ask
description: Asks each question a form had that nothing known answers.
trigger: { becomes: Open, in: Questions for you }
steps:
  - name: Look again
    does: Says which jobs wait on it.
    on: Questions for you
    runs: { script: scripts/take/run.js }
  - name: Questions
    does: Each question is asked once.
    on: Questions for you
    asks: { shows: [Asked by], fills: Answer, options: Choices, yes: Answered }
    outcomes:
      - { name: Answered, does: The answer is kept., sets: { State: Answered } }
  - name: Take the answer
    does: Puts the answer in the form that asked it and moves the job on.
    on: Jobs
    runs: { script: scripts/take/run.js }
    outcomes:
      - { name: The form goes on, does: The rest of the form is read., sets: { Stage: Getting ready } }
      - { name: Nothing left, does: It waits for a yes., sets: { Stage: Review } }
---
What only the person knows, asked once.
