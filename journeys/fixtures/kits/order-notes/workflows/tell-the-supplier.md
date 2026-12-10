---
name: Tell the supplier
description: Emails the flour supplier what to send this week, through the owner's Gmail.
trigger: { every: day, at: '07:00' }
effects: [connections.act]
needs: { connectors: [gmail] }
steps:
  - name: Tell the supplier
    does: Sends the supplier one email listing what to order, from the owner's Gmail, on the owner's yes.
    runs: { script: scripts/tell/run.js }
---
Tells the supplier what to send.
