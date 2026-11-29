# The window's rules held everywhere, by tests

29 Nov. Step 2 of the UI standardisation, from its doc and Kenil's calls (all as recommended but
call 1: "remove double click … except where it is values"). Each row the review asked to be held
everywhere now has a test in look.test that reads the window's code and fails naming the file and
line.

A double-click edits a value (a cell, a row's or a task's title, a rule's, a boundary's or a How to
work line, a memory, an agent's instructions) and never a name: a module, a table's tab, a saved
list and the workspace's name and picture rename from their right-click menu alone, and a page's
title gained Rename on its right-click (L52, test S4).

One act, one word, one icon (`acts.tsx`, L51): the parts page lists them; a test fails on another
icon beside an act's word, and on Delete, Disconnect or Send shown as an icon alone. A cell's Edit,
the workspace's Rename and New module's Send took their act's icon; Ask about this is the chat icon;
Retry has its circular icon. Icons lead their words (L15, test). Every press that asks the core
goes through `useAct` (L43, test): Clear on Home, Run again on a task, Stop, Download, Open System
Settings, the model picker, Yes that's me, Sign out and a confirm's own button now turn while the
core answers and go once. What opens beside goes by the one opener (L14, test): a task from Tasks,
a person from People, a page's figure, a file and a rule's Details. A card's third answer is the
chat icon beside the tick and the cross (`Chat`, L20). Sync replaces Read now in the window (the
core's own words follow in step 3). A status mark means one thing everywhere (S9, test): yellow
needs you (the rail's "waits for your yes" turned yellow), and where a mark and a word said the
same thing the word is now its tip (the Agents list's Failed, a card's Needs you, a connection
line's state). A screen explains itself in its ⓘ (R10, test): an agent's earlier instructions and
an automation's check moved there; steps to take now stay, marked `data-step`.

ui-rules: S3, S4, S9, T1, T19, R10, A11, L11, L14, L15, L20, L29, L43, W2 changed; L51 and L52 new.

On his look: the chat icon is on every card (questions, permissions, sign-ins, drafts, files, pairs,
reviews), at the end of its answers; on his "yes replace" it takes the place of the "Or answer in
your own words" box under a question's choices (A9). A card whose only answer is the person's own
words keeps its box.
Then, on his word ("should not take me to alpha chat"), the chat icon opens a box in the card
itself (`CardChat.tsx`): a question takes the words as its answer, any other card sends them to
Alpha about the card, said at the foot. The jump to the chat, and Home's "About …:" words put in
its box, are gone.
