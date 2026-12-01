//! Focused window on Linux.
//!
//! Wayland has no shared API for this, so each compositor is asked in its own
//! way: Hyprland and Sway through their IPC tools, everything else through X11
//! (which also covers XWayland windows). GNOME and KDE on Wayland expose
//! nothing without an extension, so they get `None`.

use super::ActiveContext;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::time::Duration;

/// Longest wait for a compositor IPC tool. Context is a nicety; it must not
/// delay the start of a recording.
const IPC_TIMEOUT: Duration = Duration::from_millis(250);

pub(super) fn capture() -> Option<ActiveContext> {
    if std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").is_some() {
        if let Some(ctx) = hyprland() {
            return Some(ctx);
        }
    }
    if std::env::var_os("SWAYSOCK").is_some() {
        if let Some(ctx) = sway() {
            return Some(ctx);
        }
    }
    if std::env::var_os("DISPLAY").is_some() {
        return x11::capture();
    }
    None
}

/// Runs a command and returns its stdout, giving up after [`IPC_TIMEOUT`].
fn run_with_timeout(program: &str, args: &[&str]) -> Option<String> {
    let mut child = Command::new(program)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let mut stdout = child.stdout.take()?;
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        let mut out = String::new();
        let _ = std::io::Read::read_to_string(&mut stdout, &mut out);
        let _ = tx.send(out);
    });
    let out = rx.recv_timeout(IPC_TIMEOUT).ok();
    let _ = child.kill();
    let _ = child.wait();
    out
}

fn hyprland() -> Option<ActiveContext> {
    let json = run_with_timeout("hyprctl", &["activewindow", "-j"])?;
    parse_hyprland(&json)
}

pub(crate) fn parse_hyprland(json: &str) -> Option<ActiveContext> {
    let value: serde_json::Value = serde_json::from_str(json).ok()?;
    let class = value.get("class")?.as_str().unwrap_or_default();
    let title = value
        .get("title")
        .and_then(|t| t.as_str())
        .unwrap_or_default();
    Some(ActiveContext::new(class, &class.to_lowercase(), title))
}

fn sway() -> Option<ActiveContext> {
    let json = run_with_timeout("swaymsg", &["-t", "get_tree"])?;
    parse_sway(&json)
}

pub(crate) fn parse_sway(json: &str) -> Option<ActiveContext> {
    let tree: serde_json::Value = serde_json::from_str(json).ok()?;
    let node = find_focused(&tree)?;
    let app_id = node
        .get("app_id")
        .and_then(|v| v.as_str())
        .or_else(|| {
            node.get("window_properties")
                .and_then(|p| p.get("class"))
                .and_then(|v| v.as_str())
        })
        .unwrap_or_default();
    let title = node
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or_default();
    Some(ActiveContext::new(app_id, &app_id.to_lowercase(), title))
}

fn find_focused(node: &serde_json::Value) -> Option<&serde_json::Value> {
    if node.get("focused").and_then(|f| f.as_bool()) == Some(true)
        && node.get("type").and_then(|t| t.as_str()) != Some("workspace")
    {
        return Some(node);
    }
    for key in ["nodes", "floating_nodes"] {
        if let Some(children) = node.get(key).and_then(|n| n.as_array()) {
            for child in children {
                if let Some(found) = find_focused(child) {
                    return Some(found);
                }
            }
        }
    }
    None
}

mod x11 {
    use super::ActiveContext;
    use x11rb::connection::Connection;
    use x11rb::protocol::xproto::{AtomEnum, ConnectionExt, Window};
    use x11rb::rust_connection::RustConnection;

    pub(super) fn capture() -> Option<ActiveContext> {
        let (conn, screen) = RustConnection::connect(None).ok()?;
        let root = conn.setup().roots.get(screen)?.root;
        let net_active = atom(&conn, b"_NET_ACTIVE_WINDOW")?;
        let reply = conn
            .get_property(false, root, net_active, AtomEnum::WINDOW, 0, 1)
            .ok()?
            .reply()
            .ok()?;
        let window: Window = reply.value32()?.next()?;
        if window == 0 {
            return None;
        }
        let utf8 = atom(&conn, b"UTF8_STRING")?;
        let net_name = atom(&conn, b"_NET_WM_NAME")?;
        let title = string_property(&conn, window, net_name, utf8)
            .or_else(|| {
                string_property(
                    &conn,
                    window,
                    AtomEnum::WM_NAME.into(),
                    AtomEnum::STRING.into(),
                )
            })
            .unwrap_or_default();
        // WM_CLASS holds "instance\0Class\0".
        let class = string_property(
            &conn,
            window,
            AtomEnum::WM_CLASS.into(),
            AtomEnum::STRING.into(),
        )
        .unwrap_or_default();
        let mut parts = class.split('\0').filter(|s| !s.is_empty());
        let instance = parts.next().unwrap_or_default().to_string();
        let class_name = parts.next().unwrap_or(&instance).to_string();
        Some(ActiveContext::new(
            &class_name,
            &instance.to_lowercase(),
            &title,
        ))
    }

    fn atom(conn: &RustConnection, name: &[u8]) -> Option<u32> {
        Some(conn.intern_atom(false, name).ok()?.reply().ok()?.atom)
    }

    fn string_property(
        conn: &RustConnection,
        window: Window,
        property: u32,
        kind: u32,
    ) -> Option<String> {
        let reply = conn
            .get_property(false, window, property, kind, 0, 1024)
            .ok()?
            .reply()
            .ok()?;
        if reply.value.is_empty() {
            return None;
        }
        Some(String::from_utf8_lossy(&reply.value).into_owned())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_hyprland_active_window() {
        let ctx = parse_hyprland(r##"{"class":"Slack","title":"#general - Acme"}"##).unwrap();
        assert_eq!(ctx.app_name, "Slack");
        assert_eq!(ctx.app_id, "slack");
        assert_eq!(ctx.window_title, "#general - Acme");
        assert!(parse_hyprland("{}").is_none());
    }

    #[test]
    fn finds_the_focused_sway_window() {
        let tree = r#"{"type":"root","focused":false,"nodes":[
            {"type":"workspace","focused":false,"nodes":[
                {"type":"con","focused":false,"app_id":"foot","name":"shell"},
                {"type":"con","focused":true,"app_id":null,
                 "window_properties":{"class":"Code"},"name":"main.rs - Code"}
            ]}]}"#;
        let ctx = parse_sway(tree).unwrap();
        assert_eq!(ctx.app_id, "code");
        assert_eq!(ctx.window_title, "main.rs - Code");
    }
}
