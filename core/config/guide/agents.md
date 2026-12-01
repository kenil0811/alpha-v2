<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Agents: an agent a kit carries, its head, its folder, its routines and its lines.

An agent: One of the team a kit carries, in agents/<key>/: AGENT.md with its name, title, description and model on top and its instructions below, beside skills/, files/, automations/ (its routines, on a clock) and rules.yaml (its own lines). Alpha's own agents ship the same way. Use it when the kit's work needs a teammate with knowledge of its own, asked by others or woken by the module's automations. Work that only needs judgement wakes the Chief of staff instead.
- key (words, optional): Its lasting name in its source, so an update finds it; left out, its folder's name.
- name (words): What people call it, as its avatar says it.
- title (words): Its job in a few words: Learns how you work.
- description (words): When to use it: every agent reads this to decide whom to ask.
- model (words, optional): The model it runs on, one Alpha knows; left out, the desk's. Use it when its work needs a different model from the rest (a quick reader, a careful judge).

An agent's folder:
- AGENT.md: Its head (the keys below) between --- lines, then its instructions.
- skills/<name>/SKILL.md: Its how-tos, never code.
- files/: Files it reads.
- automations/<name>.md: Its routines, on a clock only: what a changed row or a filed document starts is its module's work, in the module's automations/, waking it (wakes: <key>).
- rules.yaml: Its own boundaries and How to work lines.
