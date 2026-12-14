---
name: Prepare application
description: Drafts the answers for a shortlisted job, shows them, and applies once approved.
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Prepare answers
    does: Puts the resume on the job and drafts an answer to each question of its form.
    on: Jobs
    runs: { script: scripts/prepare/run.js }
  - name: Review
    does: Shows you the resume and the answers.
    on: Jobs
    asks: { shows: [Company, Resume, Answers, Form], yes: Approve, no: Not for me, change: Prepare answers }
    outcomes:
      - { name: Not for me, does: The job goes no further., sets: { Status: Not for me } }
  - name: Submit
    does:
      - Opens the job's Form in the browser, as the person, and fills it in with the Answers of the row, each word for word as it is there, and with the row's resume file (upload).
      - Presses the button that submits it once every box the form asks for is filled, then checks that the page says it was received.
      - Where the form asks for something the Answers do not hold, leaves the form unsent and says what is missing.
    on: Jobs
    wakes: true
  - name: Mark applied
    does: Marks the job Applied once its application went out.
    on: Jobs
    runs: { script: scripts/mark/run.js }
    outcomes:
      - { name: Sent, does: The job is marked Applied., sets: { Status: Applied } }
---
Each job the person shortlists is prepared, waits for their look, and is applied for exactly as they
approved it.
