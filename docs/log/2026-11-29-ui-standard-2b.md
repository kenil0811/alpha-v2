# The leftover words and window fixes

29 Nov. Step 2b of the UI standardisation, from its doc and Kenil's calls (all six as recommended,
"2b looks good to begin"). Window only, but for two lines of guidance: nothing a press does to the
data changed.

Run now on Settings › Automations says a refusal in a line beside it, read aloud, never only in a
tip (R5; a look test now fails a `data-tip` holding the core's no). Worded buttons in a form or a
pop-up end the same way everywhere, as on a Mac: what it says at the left, any other act, Cancel's
cross, then the main act at the right edge (L7). The forms' rows of their own go through one new
part, `ui/foot.tsx`; a live page's Close comes before its act, and a decline's Back before
Decline; a look test fails a left-aligned row that starts with the main act, or a main act with
another worded button after it. The column menu's field sentence moved to its own file
(`table/AboutEditor.tsx`), its Leave it now the cross.

A high-priority task says High beside its dot (U25). A task inside a task is a step: Steps, Add a
step, and Step of … on its page (W8, new). Sign-in apps say Add, Ready and Not ready, as Setup
names only a Setup tab (W8). A finished Set up Alpha reads Done with Redo, a declined one Carry on
(U4). Your computers' Add (once Add this computer) gives three plain steps, a new link each press,
the link and a terminal's commands folded under their step, Set up Alpha's Your computer step the
same (U5, I1). The Agents list's heading has an ⓘ saying an agent is made by asking the Chief of
staff, and no Add (A11).

CLAUDE.md says to use a part from `window/src/ui/` before making a button, a field or a card, and
the pull request template asks which parts a change reused or added.

Rules: ui-rules R5, L7, U4, U5, I1, A11 changed, W8 new; the vocabulary list bans subtask,
checklist, Part of, a lone Set up, Finished. and Open it again.
