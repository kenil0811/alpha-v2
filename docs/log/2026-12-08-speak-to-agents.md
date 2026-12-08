# 8 Dec 2026: Speak to agents

Step 2 of the 8 Dec plan (export, voice, files), on Kenil's yes to the proposal (21:15): local
Alphas first, through the Mac's own speech recognition, with no second model provider.

- **The mic** (`ui/speak.tsx`, a new part on #/parts) sits in every message box: a conversation's
  (an agent's chat, the Chief of staff, a task's thread, a build), Home's and New module's. Press
  it and it turns into a red Listening at the box's height; press again and the words land where
  the caret was, unsent. Esc, or hiding the window, drops what was heard. In a browser tab, for a
  member coming in from another computer and on a server Alpha it is not there (ui-rules A3; L45
  gains a line: spoken words are the person's own).
- **The listener** (`desktop/mac/listen.swift`) is carried inside Alpha.app beside its program,
  built by the app's `build.rs` and bundled as `externalBin` (`tauri.macos.conf.json`). On macOS 26
  it uses SpeechAnalyzer (the newer transcriber where the Mac's language has it, else dictation's);
  on 14 and 15 the older recogniser, held to the device. Audio stays in memory and is dropped once
  the words are back. Alpha.app's Info.plist gains the microphone's and speech recognition's words.
- **The Mac app** gains three commands, `listen_start`, `listen_stop` and `listen_cancel`
  (`desktop/src/listen.rs`), which only the core's pages in Alpha's own window may call
  (`capabilities/core.json`). Nothing passes through the core.
- `pnpm voice-check`: the Mac speaks two made-up sentences into files with `say`, and a freshly
  built listener must give back their words. It needs a Mac and its speech model, so it is not in
  `pnpm check`. Passed. The older recogniser is refused to a command in a terminal by macOS, so it
  is not seen working until a Mac on 14 or 15 runs it in the app.
- `pnpm mac` builds from `desktop/` (it still named the old `mac/`).

Kenil's trial (21:23), in his Mac app rebuilt in place, the mic in a conversation's box: "ok
worked".

GitHub's check on 1e3d85e9 failed one Bridge test, "turns a removed computer away at once": on a
slow machine the Bridge came online before its folder's connection landed, so the removal found
nothing to pause. The test now waits for both (Kenil's yes, 21:28).
