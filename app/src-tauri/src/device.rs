//! Which computer this is, for keeping a license on one device: a one-way
//! hash of the operating system's machine id (so the raw id never leaves the
//! computer), the computer's name to show on the license page, and the
//! platform.

use sha2::{Digest, Sha256};
use std::sync::OnceLock;

/// SHA-256 of the machine id, as 64 hex characters. Stable across launches
/// and app updates; changes only when the operating system is reinstalled.
pub fn id() -> &'static str {
    static ID: OnceLock<String> = OnceLock::new();
    ID.get_or_init(|| {
        let raw = machine_id().unwrap_or_else(fallback_id);
        hash(&raw)
    })
}

pub fn hash(raw: &str) -> String {
    let digest = Sha256::digest(format!("marshmemos-device:{}", raw.trim()).as_bytes());
    digest.iter().map(|b| format!("{b:02x}")).collect()
}

/// "macos", "windows" or "linux".
pub fn platform() -> &'static str {
    if cfg!(target_os = "macos") {
        "macos"
    } else if cfg!(target_os = "windows") {
        "windows"
    } else {
        "linux"
    }
}

/// The name people know the computer by ("Ana's MacBook Air").
pub fn name() -> String {
    computer_name()
        .map(|n| n.trim().to_string())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| "This computer".to_string())
}

/// With no readable machine id, a random id kept beside the app's data.
fn fallback_id() -> String {
    let path = dirs_path().join("marshmemos-device-id");
    if let Ok(existing) = std::fs::read_to_string(&path) {
        if !existing.trim().is_empty() {
            return existing;
        }
    }
    let fresh = format!(
        "{:x}{:x}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0),
        std::process::id()
    );
    let _ = std::fs::create_dir_all(dirs_path());
    let _ = std::fs::write(&path, &fresh);
    fresh
}

fn dirs_path() -> std::path::PathBuf {
    std::env::var_os(if cfg!(windows) { "APPDATA" } else { "HOME" })
        .map(std::path::PathBuf::from)
        .unwrap_or_else(std::env::temp_dir)
}

#[cfg(target_os = "linux")]
fn machine_id() -> Option<String> {
    ["/etc/machine-id", "/var/lib/dbus/machine-id"]
        .iter()
        .find_map(|p| std::fs::read_to_string(p).ok())
        .filter(|s| !s.trim().is_empty())
}

#[cfg(target_os = "linux")]
fn computer_name() -> Option<String> {
    std::fs::read_to_string("/etc/hostname")
        .ok()
        .or_else(|| command("hostname", &[]))
}

#[cfg(target_os = "macos")]
fn machine_id() -> Option<String> {
    let out = command("ioreg", &["-rd1", "-c", "IOPlatformExpertDevice"])?;
    out.lines()
        .find(|l| l.contains("IOPlatformUUID"))
        .and_then(|l| l.split('"').nth(3))
        .map(str::to_string)
}

#[cfg(target_os = "macos")]
fn computer_name() -> Option<String> {
    command("scutil", &["--get", "ComputerName"]).or_else(|| command("hostname", &[]))
}

#[cfg(target_os = "windows")]
fn machine_id() -> Option<String> {
    let out = command(
        "reg",
        &[
            "query",
            r"HKLM\SOFTWARE\Microsoft\Cryptography",
            "/v",
            "MachineGuid",
        ],
    )?;
    out.lines()
        .find(|l| l.contains("MachineGuid"))
        .and_then(|l| l.split_whitespace().last())
        .map(str::to_string)
}

#[cfg(target_os = "windows")]
fn computer_name() -> Option<String> {
    std::env::var("COMPUTERNAME").ok()
}

#[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
fn machine_id() -> Option<String> {
    None
}

#[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
fn computer_name() -> Option<String> {
    None
}

#[allow(dead_code)]
fn command(program: &str, args: &[&str]) -> Option<String> {
    let mut cmd = std::process::Command::new(program);
    cmd.args(args);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let out = cmd.output().ok()?;
    out.status
        .success()
        .then(|| String::from_utf8_lossy(&out.stdout).into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_id_is_a_stable_hash_not_the_raw_id() {
        let a = hash("4C4C4544-0042-3010");
        assert_eq!(a.len(), 64);
        assert!(a.chars().all(|c| c.is_ascii_hexdigit()));
        assert_eq!(
            a,
            hash(" 4C4C4544-0042-3010\n"),
            "whitespace doesn't change it"
        );
        assert_ne!(a, hash("4C4C4544-0042-3011"));
        assert!(!a.contains("4c4c4544"));
        assert_eq!(id(), id());
        assert_eq!(id().len(), 64);
    }
}
