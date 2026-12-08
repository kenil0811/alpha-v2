//! Speaking to agents (the 8 Dec plan, step 2): the mic in a message box runs Alpha's listener
//! (mac/listen.swift), which the app carries beside its own program, so macOS asks for the
//! microphone on Alpha's behalf. Only the core's pages in Alpha's own window may call these
//! (capabilities/core.json): a browser tab, a member on another computer and a server Alpha never
//! reach this Mac's microphone. The words come back to the box; nothing is sent by speaking, and
//! no audio is kept. On a PC there is no listener yet, and the mic does not show.
use serde_json::{json, Value};
use std::sync::Mutex;

#[cfg(target_os = "macos")]
use std::io::{BufRead, BufReader, Write};
#[cfg(target_os = "macos")]
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};

/// The listener while it listens: at most one, for the one window.
#[derive(Default)]
pub struct Listener(Mutex<Option<Ear>>);

#[cfg(target_os = "macos")]
pub struct Ear {
    child: Child,
    stdin: ChildStdin,
    out: BufReader<ChildStdout>,
}
#[cfg(not(target_os = "macos"))]
pub struct Ear;

fn failed(problem: &str) -> Value {
    json!({ "ok": false, "problem": problem, "why": "failed" })
}

/// The listener's next answer, one JSON line; "preparing" (its model coming the first time) is
/// passed over, as the window already says it is getting ready.
#[cfg(target_os = "macos")]
fn answer(out: &mut BufReader<ChildStdout>) -> Option<Value> {
    loop {
        let mut line = String::new();
        if out.read_line(&mut line).ok()? == 0 {
            return None;
        }
        let v: Value = serde_json::from_str(line.trim()).ok()?;
        if v.get("preparing").is_none() {
            return Some(v);
        }
    }
}

impl Listener {
    /// Stops listening and drops what was heard: Esc, the window hidden, or a new start.
    pub fn cancel(&self) {
        let ear = self.0.lock().ok().and_then(|mut e| e.take());
        #[cfg(target_os = "macos")]
        if let Some(mut ear) = ear {
            let _ = ear.stdin.write_all(b"cancel\n");
            let _ = ear.child.kill();
            let _ = ear.child.wait();
        }
        #[cfg(not(target_os = "macos"))]
        let _ = ear;
    }
}

/// Starts listening: {ok: true} once the microphone is on, else what stopped it (why: microphone,
/// language or failed).
#[tauri::command(async)]
pub fn listen_start(listener: tauri::State<'_, Listener>) -> Value {
    listener.cancel();
    #[cfg(target_os = "macos")]
    {
        let Some(exe) = std::env::current_exe().ok().and_then(|p| p.parent().map(|d| d.join("alpha-listen")))
        else {
            return failed("Alpha's listener is not in this app.");
        };
        let mut child = match Command::new(exe)
            .arg("mic")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
        {
            Ok(c) => c,
            Err(_) => return failed("Alpha's listener did not start."),
        };
        let (Some(stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else {
            let _ = child.kill();
            return failed("Alpha's listener did not start.");
        };
        let mut out = BufReader::new(stdout);
        return match answer(&mut out) {
            Some(v) if v.get("listening") == Some(&Value::Bool(true)) => {
                if let Ok(mut held) = listener.0.lock() {
                    *held = Some(Ear { child, stdin, out });
                }
                json!({ "ok": true })
            }
            Some(v) => {
                let _ = child.wait();
                v
            }
            None => {
                let _ = child.kill();
                let _ = child.wait();
                failed("Alpha's listener stopped before it could listen.")
            }
        };
    }
    #[cfg(not(target_os = "macos"))]
    failed("Speaking to Alpha works on a Mac for now.")
}

/// Stops listening and gives back the words: {ok: true, text}.
#[tauri::command(async)]
pub fn listen_stop(listener: tauri::State<'_, Listener>) -> Value {
    let ear = listener.0.lock().ok().and_then(|mut e| e.take());
    #[cfg(target_os = "macos")]
    {
        let Some(mut ear) = ear else {
            return failed("Alpha was not listening.");
        };
        if ear.stdin.write_all(b"stop\n").and_then(|_| ear.stdin.flush()).is_err() {
            let _ = ear.child.kill();
            let _ = ear.child.wait();
            return failed("Alpha's listener stopped before your words came back.");
        }
        let said = answer(&mut ear.out);
        let _ = ear.child.wait();
        return said.unwrap_or_else(|| failed("Alpha's listener stopped before your words came back."));
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = ear;
        failed("Speaking to Alpha works on a Mac for now.")
    }
}

/// Stops listening and drops what was heard.
#[tauri::command(async)]
pub fn listen_cancel(listener: tauri::State<'_, Listener>) {
    listener.cancel();
}
