//! Frontmost app on macOS: NSWorkspace for the app, and the Accessibility API
//! for the focused window's title (only when the app is already trusted for
//! Accessibility, which dictation needs anyway to paste).

#![allow(unused_unsafe)]

use super::ActiveContext;
use core_foundation::base::{CFRelease, CFTypeRef, TCFType};
use core_foundation::string::{CFString, CFStringRef};
use objc2_app_kit::NSWorkspace;
use std::ffi::c_void;

type AXUIElementRef = *const c_void;
type AXError = i32;
const AX_ERROR_SUCCESS: AXError = 0;

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> bool;
    fn AXUIElementCreateApplication(pid: i32) -> AXUIElementRef;
    fn AXUIElementCopyAttributeValue(
        element: AXUIElementRef,
        attribute: CFStringRef,
        value: *mut CFTypeRef,
    ) -> AXError;
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    fn CFGetTypeID(cf: CFTypeRef) -> usize;
    fn CFStringGetTypeID() -> usize;
}

pub(super) fn capture() -> Option<ActiveContext> {
    let (name, bundle_id, pid) = unsafe {
        let workspace = NSWorkspace::sharedWorkspace();
        let app = workspace.frontmostApplication()?;
        let name = app
            .localizedName()
            .map(|s| s.to_string())
            .unwrap_or_default();
        let bundle_id = app
            .bundleIdentifier()
            .map(|s| s.to_string())
            .unwrap_or_default();
        (name, bundle_id, app.processIdentifier())
    };
    let title = focused_window_title(pid).unwrap_or_default();
    Some(ActiveContext::new(&name, &bundle_id, &title))
}

/// Copies an attribute; the caller owns (and must release) the result.
unsafe fn copy_attribute(element: AXUIElementRef, name: &str) -> Option<CFTypeRef> {
    let attribute = CFString::new(name);
    let mut value: CFTypeRef = std::ptr::null();
    let status =
        AXUIElementCopyAttributeValue(element, attribute.as_concrete_TypeRef(), &mut value);
    (status == AX_ERROR_SUCCESS && !value.is_null()).then_some(value)
}

fn focused_window_title(pid: i32) -> Option<String> {
    if pid <= 0 || unsafe { !AXIsProcessTrusted() } {
        return None;
    }
    unsafe {
        let app = AXUIElementCreateApplication(pid);
        if app.is_null() {
            return None;
        }
        let window = copy_attribute(app, "AXFocusedWindow");
        CFRelease(app as CFTypeRef);
        let window = window?;
        let title = copy_attribute(window as AXUIElementRef, "AXTitle");
        CFRelease(window);
        let title = title?;
        let text = if CFGetTypeID(title) == CFStringGetTypeID() {
            // Wrap under the create rule: the CFString releases the copy.
            Some(CFString::wrap_under_create_rule(title as CFStringRef).to_string())
        } else {
            CFRelease(title);
            None
        };
        text
    }
}
