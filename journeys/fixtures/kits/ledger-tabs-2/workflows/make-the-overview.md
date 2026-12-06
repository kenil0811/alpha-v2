---
name: Make the overview
description: Makes each client's Overview every morning, skipping clients whose months did not change.
trigger: { every: day, at: "05:00" }
steps:
  - name: Make the overview
    does: Makes each client's Overview every morning, skipping clients whose months did not change.
    makes: { tab: overview }
---
Makes the Overview tab for every client at 05:00. A client whose months did not change since their
Overview was made is skipped.
