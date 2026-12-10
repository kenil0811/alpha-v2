---
name: Tasks from meeting notes
description: Proposes the tasks in a meeting note on one card, and makes them on your yes.
trigger: { changes: [Notes] }
steps:
  - name: Find the meeting notes
    does: Finds the meeting notes whose words changed since their tasks were last proposed.
    runs: { script: scripts/read-for-tasks/run.js }
  - name: Propose the tasks
    does: The workspace's agent reads each note and proposes the tasks in it on one card, each with whose it is; nothing is made before your yes.
    wakes: workspace
    runs: { script: scripts/check-meeting-notes/check.js }
touches: [Notes]
budget: { minutes: 10, runs: 24 }
---
For each meeting note found, read its words and find the tasks in it: something one of you said
you would do, or was asked to do. Leave out what was only discussed.

Put them to the person on one card for each note, a line for each task: what to do, in a few
plain words, whose it is (one of the two of you, by name, as the note says; the note's writer when
it does not say), and a due date only where the note gives one. Say nothing on the card about how
you found them.

On the person's yes, make each task they kept, placed on the note's first feature, or its first
issue, or the note itself. Make nothing before the yes, and nothing they dropped. A note with no
task in it needs no card.
