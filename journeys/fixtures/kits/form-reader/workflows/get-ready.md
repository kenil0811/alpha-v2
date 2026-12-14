---
name: Get ready
description: Reads a job's form by filling in what is known, and finds what only the person can answer. It sends nothing.
trigger: { becomes: Getting ready, in: Jobs }
steps:
  - name: Start
    does: Puts the resume on the job.
    on: Jobs
    runs: { script: scripts/start/run.js }
  - name: Read the form
    does:
      - Opens the job's Form as the person, starts the application there, and goes through every part of it, filling in what Known holds. It never presses what sends the form.
      - Each thing the form asks becomes a row of Form answers first, with Question as the form asks it, what it Takes, the Rule it gives for it, the Choices it offers one a line, and the Answer from Known, matched by meaning; a choice is one of the form's own, word for word. Pay, years and days take a number, digits alone, and where Known has only words for it the Answer stays empty. What Known does not hold stays empty. A row already there is used as it is.
      - Stops where an answer it must have is not known, with Form read set to In part, or at the last part before sending, with Form read set to To the end.
    on: Jobs
    wakes: true
    reads_form: true
  - name: Check
    does: Turns each question with no answer into one for the person.
    on: Jobs
    runs: { script: scripts/check/run.js }
    outcomes:
      - { name: Something to ask, does: It waits for an answer., sets: { Stage: Questions } }
      - { name: Ready, does: It waits for a yes., sets: { Stage: Review } }
---
Gets a job's application ready to look at. Never guess what only the person knows.
