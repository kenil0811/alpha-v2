# 12 December 2026: files for the Module builder

Kenil: "give me an option to upload a file in module builder as well, so I can upload specifications".

- **There was one, and it did not say so.** New module's Import took a module sent as a file, and any
  other file went to the builder. It is now two: **Attach files**, for what the builder should read,
  and **Import a module**. Files can be dropped on the page or pasted, taken out again, and sent
  alone. Every question of a build, its brief and what is Ready take them too, by a paperclip. The
  build shows them by their names; it used to show their ids.
- **A Word document was kept and never read.** It is read now by its paragraphs, headings, lists and
  table rows, in order (`connectors/files/src/word.ts`), wherever Alpha reads a file.
- **A picture is shown to the agent that opens it** (a sketch of a screen, a photo of a form), and a
  PDF still being taken in is waited for, where the agent was told to ask again.
- **A specification is followed.** The builder's `finding-the-need` says to read it whole, to ask
  nothing it answers and to build in its names. The brief has a line of its own, Left out, for what
  of it is not built and why.
- The journey `a-build-from-a-specification`, on a made-up Word document: its first run built all of
  it but the brief said nothing of what was left out; its second passed (4 minutes, $1.44).
