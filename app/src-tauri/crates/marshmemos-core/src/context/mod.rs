//! The app the user is dictating into.
//!
//! [`capture`] reads the frontmost application when a dictation starts, so the
//! text can be formatted for it. Every platform call is best effort: when the
//! OS doesn't say (GNOME on Wayland, a missing permission) the result is
//! `None` and dictation carries on with the general style.

use serde::{Deserialize, Serialize};

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "windows")]
mod windows;

/// Longest window title kept. Titles can hold document names and email
/// subjects; past this they add nothing to formatting decisions.
pub const MAX_TITLE_CHARS: usize = 120;

/// What is known about the focused app.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct ActiveContext {
    /// Display name, such as "Slack" or "Google Chrome".
    pub app_name: String,
    /// Stable identifier: the bundle id on macOS ("com.tinyspeck.slackmacgap"),
    /// the lowercased executable name on Windows ("slack.exe"), and the
    /// window class or app id on Linux ("slack").
    pub app_id: String,
    /// Title of the focused window, possibly empty.
    pub window_title: String,
}

impl ActiveContext {
    pub fn new(app_name: &str, app_id: &str, window_title: &str) -> Self {
        Self {
            app_name: crate::text::clean_line(app_name, 80),
            app_id: crate::text::clean_line(app_id, 120),
            window_title: crate::text::clean_line(window_title, MAX_TITLE_CHARS),
        }
    }

    pub fn is_empty(&self) -> bool {
        self.app_name.is_empty() && self.app_id.is_empty() && self.window_title.is_empty()
    }

    /// The same context with the window title removed, for users who don't
    /// want titles (which can contain private text) sent to a cloud model.
    pub fn without_title(&self) -> Self {
        Self {
            window_title: String::new(),
            ..self.clone()
        }
    }

    /// The name to show for this app, falling back to its identifier.
    pub fn display_name(&self) -> &str {
        if self.app_name.is_empty() {
            &self.app_id
        } else {
            &self.app_name
        }
    }
}

/// Reads the frontmost app and its focused window. Returns `None` when the
/// platform doesn't expose it.
pub fn capture() -> Option<ActiveContext> {
    let context = platform_capture()?;
    (!context.is_empty()).then_some(context)
}

#[cfg(target_os = "macos")]
fn platform_capture() -> Option<ActiveContext> {
    macos::capture()
}

#[cfg(target_os = "windows")]
fn platform_capture() -> Option<ActiveContext> {
    windows::capture()
}

#[cfg(target_os = "linux")]
fn platform_capture() -> Option<ActiveContext> {
    linux::capture()
}

#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
fn platform_capture() -> Option<ActiveContext> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_cleans_fields() {
        let ctx = ActiveContext::new(" Slack\n", "com.tinyspeck.slackmacgap", "#general\t- Acme");
        assert_eq!(ctx.app_name, "Slack");
        assert_eq!(ctx.window_title, "#general - Acme");
    }

    #[test]
    fn long_titles_are_cut() {
        let ctx = ActiveContext::new("App", "app", &"x".repeat(500));
        assert_eq!(ctx.window_title.chars().count(), MAX_TITLE_CHARS);
    }

    #[test]
    fn display_name_falls_back_to_id() {
        assert_eq!(ActiveContext::new("", "code", "").display_name(), "code");
        assert!(ActiveContext::default().is_empty());
    }

    #[test]
    fn capture_never_panics() {
        // Headless CI has no focused window; this only checks the call is safe.
        let _ = capture();
    }
}
