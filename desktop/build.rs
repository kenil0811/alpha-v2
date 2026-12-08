fn main() {
    // the Mac's listener (mac/listen.swift), built for the app to carry beside its own program
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        listener();
    }
    // the shell's own commands, so a capability can let the core's pages call them by name
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "install",
            "install_plan",
            "install_quit",
            "install_restart",
            "start_core",
            "listen_start",
            "listen_stop",
            "listen_cancel",
        ]),
    ))
    .expect("the shell's build");
}

/// Alpha's listener, compiled with the Mac's own Swift into build/alpha-listen-<target>, where the
/// bundler finds it (tauri.macos.conf.json's externalBin); Apple silicon and Intel alike, macOS 14
/// and later, as the app.
fn listener() {
    println!("cargo:rerun-if-changed=mac/listen.swift");
    let target = std::env::var("TARGET").expect("cargo names the target");
    let arch = if target.starts_with("aarch64") { "arm64" } else { "x86_64" };
    std::fs::create_dir_all("build").expect("the build folder");
    let out = format!("build/alpha-listen-{target}");
    let ok = std::process::Command::new("xcrun")
        .args(["swiftc", "-O", "-target", &format!("{arch}-apple-macos14"), "-o", &out])
        .arg("mac/listen.swift")
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    assert!(ok, "Alpha's listener (mac/listen.swift) did not build: xcrun swiftc failed");
}
