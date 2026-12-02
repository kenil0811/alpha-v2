# 2 Dec 2026: A deeper Module builder: research, more questions, more ways to answer

Kenil (12:59): "the module builder is still too basic, it needs to research more, ask more
questions, allow multi select/diff formats of answering". His yes (13:00) to A, B and C; D
(re-asking an earlier answer) left for later. Step 5 pushed first (8439a642).

- A. Every question card an agent puts with ask (not only a build's) says how it is answered
  (`answer_as`, kept on the card as its `asked` call): one of its options (or their own words),
  several (tick each that fits, then Done, answered as "A; B"), a number, a date, or a few words
  typed in. Every question but a plain Yes and No offers Not sure, you decide, and the agent then
  chooses and says what. `ui/choices.tsx` ticks several (on #/parts); `ui/question.tsx` takes a
  typed answer; ui-rules R9's list rows unchanged.
- B. A new module's brief comes only after the build has looked something up (a web search or
  read, a site, the person's own files or connections, by its own steps' lines), and says what it
  found and where (rule D16's words). A change to a module, and a build Set up Alpha started, are
  exempt.
- C. Before a new module's brief the builder knows who uses it, how the work is done today, where
  the data is, how often, what is decided from it and what working looks like, each asked or found
  (its instructions and the finding-the-need skill: usually three to six questions, each building
  on the last, asked the way it is best answered); the brief carries them as `know`, each with where
  it came from (you, found, assumed), refused without it, and the flow shows them folded as What I
  know ("4 from you, 1 found, 1 assumed").
- Journeys ($4.94): the-builder-looks-it-up, a-built-reader-waits-for-turn-it-on and
  a-change-built-on-a-module pass; the-builder-briefs-before-it-builds now asks two questions and
  briefs with what it knows, and failed only on its steps: two were left waiting for the person
  ("Bring in your spreadsheet", a tab it put off) when Ready came, which Ready then said.
