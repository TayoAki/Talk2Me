//! Marshmemos' license key and trial.
//!
//! The key and the trial start date live in their own store, apart from
//! settings, so resetting settings doesn't touch either. Keys are verified
//! offline against the public key compiled into release builds
//! (`MARSHMEMOS_LICENSE_PUBLIC_KEY`); see `crates/marshmemos-core/src/license.rs`.
//!
//! Builds that know the Marshmemos site (`MARSHMEMOS_SITE_URL`) keep a license
//! on one computer: activating sends the key and this computer's hashed id to
//! the site once, and stores the signed activation it returns, which is
//! checked offline from then on. Once a day the app asks the site whether
//! the license is still on this computer; only a clear "no" (moved or
//! refunded) takes it off, never a network failure. See `site/` for the
//! server side.

use crate::notices::{self, Notice, NoticeCode, NoticeSource};
use log::{info, warn};
use marshmemos_core::license::{self, DeviceCheck, Entitlement, LicensePayload};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_store::StoreExt;

const LICENSE_STORE_PATH: &str = "license_store.json";
const KEY_FIELD: &str = "license_key";
const ACTIVATION_FIELD: &str = "license_activation";
const CHECKED_FIELD: &str = "license_checked_at";
/// Why the license came off this computer: "released" or "refunded".
const MOVED_FIELD: &str = "license_moved";
const TRIAL_FIELD: &str = "trial_started_at";
/// How often the app asks the site whether the license is still here.
const CHECK_EVERY_SECS: u64 = 86_400;
const REQUEST_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(20);

/// Length of the free trial of Pro features.
pub const TRIAL_DAYS: u32 = 14;

/// License ids of refunded or leaked keys. Add an id and ship an update to
/// revoke a key.
const REVOKED_IDS: &[&str] = &[];

/// The site that sells and activates licenses, from `MARSHMEMOS_SITE_URL`
/// (in debug builds also at run time). Without it, a valid key is enough.
fn site_url() -> Option<String> {
    let compiled = option_env!("MARSHMEMOS_SITE_URL").map(str::to_string);
    #[cfg(debug_assertions)]
    let compiled = compiled.or_else(|| std::env::var("MARSHMEMOS_SITE_URL").ok());
    compiled
        .map(|u| u.trim().trim_end_matches('/').to_string())
        .filter(|u| u.starts_with("https://") || u.starts_with("http://"))
}

/// Where "Buy" goes: `MARSHMEMOS_BUY_URL`, else the site's pricing.
pub fn buy_url() -> String {
    option_env!("MARSHMEMOS_BUY_URL")
        .map(str::to_string)
        .or_else(|| site_url().map(|site| format!("{site}/#pricing")))
        .unwrap_or_else(|| "https://github.com/TayoAki/Talk2Me#buy".to_string())
}

/// Raised once per launch, so an expired trial doesn't nag on every dictation.
static TRIAL_NOTICE_SHOWN: AtomicBool = AtomicBool::new(false);

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// The public key licenses are checked against: the one compiled in, or in
/// debug builds the `MARSHMEMOS_LICENSE_PUBLIC_KEY` environment variable at run
/// time, so keys can be tested without a release build.
fn public_key() -> Option<license::VerifyingKey> {
    let compiled = option_env!("MARSHMEMOS_LICENSE_PUBLIC_KEY").map(str::to_string);
    #[cfg(debug_assertions)]
    let compiled = compiled.or_else(|| std::env::var("MARSHMEMOS_LICENSE_PUBLIC_KEY").ok());
    compiled.and_then(|hex| license::parse_public_key(&hex).ok())
}

fn store(app: &AppHandle) -> Option<std::sync::Arc<tauri_plugin_store::Store<tauri::Wry>>> {
    app.store(crate::portable::store_path(LICENSE_STORE_PATH))
        .map_err(|e| warn!("Could not open the license store: {e}"))
        .ok()
}

/// When the trial started, starting it now on first use.
fn trial_started_at(app: &AppHandle) -> u64 {
    let Some(store) = store(app) else {
        return now_secs();
    };
    if let Some(started) = store.get(TRIAL_FIELD).and_then(|v| v.as_u64()) {
        return started;
    }
    let now = now_secs();
    store.set(TRIAL_FIELD, serde_json::json!(now));
    if let Err(e) = store.save() {
        warn!("Could not save the trial start: {e}");
    }
    now
}

fn stored(app: &AppHandle, field: &str) -> Option<String> {
    store(app)?
        .get(field)
        .and_then(|v| v.as_str().map(str::to_string))
}

fn stored_key(app: &AppHandle) -> Option<String> {
    stored(app, KEY_FIELD)
}

/// What this install may use right now.
pub fn entitlement(app: &AppHandle) -> Entitlement {
    let key = stored_key(app);
    let activation = stored(app, ACTIVATION_FIELD);
    let device_check = if site_url().is_some() {
        DeviceCheck::On {
            activation: activation.as_deref(),
            device: crate::device::id(),
        }
    } else {
        DeviceCheck::Off
    };
    Entitlement::resolve(
        key.as_deref(),
        public_key().as_ref(),
        REVOKED_IDS,
        device_check,
        trial_started_at(app),
        now_secs(),
        TRIAL_DAYS,
    )
}

/// Whether Pro features are available. Raises the "trial ended" notice the
/// first time a Pro feature is refused in this launch.
pub fn pro_available(app: &AppHandle) -> bool {
    let pro = entitlement(app).pro();
    // Headless runs (--transcribe-file) have no notice store to raise into.
    let can_notify = app.try_state::<crate::notices::NoticeStore>().is_some();
    if !pro && can_notify && !TRIAL_NOTICE_SHOWN.swap(true, Ordering::SeqCst) {
        notices::raise_without_overlay(
            app,
            Notice::new(NoticeCode::TrialEnded, NoticeSource::Dictation),
        );
    }
    pro
}

#[derive(Debug, Clone, Serialize, Deserialize, Type)]
pub struct LicenseStatus {
    pub entitlement: Entitlement,
    pub trial_days: u32,
    pub buy_url: String,
    /// False in builds made without a public key: no key can be activated.
    pub accepts_keys: bool,
    /// The site's page for moving a license between computers, when the
    /// build knows the site.
    pub manage_url: Option<String>,
    /// A saved, valid key that isn't active on this computer (it was moved
    /// to another one); `reactivate_license` tries it again.
    pub saved_license: Option<LicensePayload>,
    /// Why the license came off this computer: "released" or "refunded".
    pub moved: Option<String>,
}

fn status(app: &AppHandle) -> LicenseStatus {
    let entitlement = entitlement(app);
    let saved_license = match (&entitlement, stored_key(app), public_key()) {
        (Entitlement::Licensed { .. }, _, _) => None,
        (_, Some(key), Some(pk)) => license::verify(&key, &pk, REVOKED_IDS).ok(),
        _ => None,
    };
    LicenseStatus {
        entitlement,
        trial_days: TRIAL_DAYS,
        buy_url: buy_url(),
        accepts_keys: public_key().is_some(),
        manage_url: site_url().map(|site| format!("{site}/manage")),
        saved_license,
        moved: stored(app, MOVED_FIELD),
    }
}

fn http() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .build()
        .map_err(|_| "offline".to_string())
}

/// Asks the site to put license `key` on this computer, and returns the
/// activation it signs. Errors are codes the frontend translates:
/// `offline`, `server`, `refunded`, `bad_signature`, or
/// `other_device:<that computer's name>`.
async fn activate_online(
    site: &str,
    key: &str,
    license_id: &str,
    public_key: &license::VerifyingKey,
) -> Result<String, String> {
    let response = http()?
        .post(format!("{site}/api/activate"))
        .json(&serde_json::json!({
            "key": key,
            "device": crate::device::id(),
            "device_name": crate::device::name(),
            "platform": crate::device::platform(),
        }))
        .send()
        .await
        .map_err(|e| {
            warn!("License activation didn't reach the site: {e}");
            "offline".to_string()
        })?;
    let ok = response.status().is_success();
    let body: serde_json::Value = response.json().await.unwrap_or_default();
    if ok {
        let token = body["activation"].as_str().ok_or("server")?;
        license::verify_activation(token, public_key, license_id, crate::device::id()).map_err(
            |e| {
                warn!("The site's activation didn't check out: {}", e.as_str());
                "server".to_string()
            },
        )?;
        return Ok(token.to_string());
    }
    Err(match body["error"].as_str() {
        Some("other_device") => format!(
            "other_device:{}",
            body["device_name"].as_str().unwrap_or_default()
        ),
        Some("refunded") => "refunded".into(),
        Some("invalid_key") => "bad_signature".into(),
        _ => "server".into(),
    })
}

/// Saves a checked key, and its activation where the build has a site.
async fn save_activated(app: &AppHandle, key: String) -> Result<LicenseStatus, String> {
    let public_key = public_key().ok_or_else(|| "no_public_key".to_string())?;
    let normalized = license::normalize_key(&key);
    let payload = license::verify(&normalized, &public_key, REVOKED_IDS)
        .map_err(|e| e.as_str().to_string())?;
    let activation = match site_url() {
        Some(site) => Some(activate_online(&site, &normalized, &payload.id, &public_key).await?),
        None => None,
    };
    let store = store(app).ok_or_else(|| "storage".to_string())?;
    store.set(KEY_FIELD, serde_json::json!(normalized));
    match activation {
        Some(token) => store.set(ACTIVATION_FIELD, serde_json::json!(token)),
        None => {
            store.delete(ACTIVATION_FIELD);
        }
    }
    store.set(CHECKED_FIELD, serde_json::json!(now_secs()));
    store.delete(MOVED_FIELD);
    store.save().map_err(|e| {
        warn!("Could not save the license key: {e}");
        "storage".to_string()
    })?;
    info!("License {} activated", payload.id);
    TRIAL_NOTICE_SHOWN.store(false, Ordering::SeqCst);
    Ok(status(app))
}

#[tauri::command]
#[specta::specta]
pub fn get_license_status(app: AppHandle) -> LicenseStatus {
    status(&app)
}

/// Checks a license key, activates it on this computer and saves it. The
/// error is a code the frontend translates: `malformed`, `bad_signature`,
/// `unsupported_version`, `revoked`, `no_public_key`, `storage`, `offline`,
/// `server`, `refunded` or `other_device:<name>`.
#[tauri::command]
#[specta::specta]
pub async fn activate_license(app: AppHandle, key: String) -> Result<LicenseStatus, String> {
    save_activated(&app, key).await
}

/// Activates the saved key on this computer again, after it was moved.
#[tauri::command]
#[specta::specta]
pub async fn reactivate_license(app: AppHandle) -> Result<LicenseStatus, String> {
    let key = stored_key(&app).ok_or_else(|| "malformed".to_string())?;
    save_activated(&app, key).await
}

/// Takes the license off this computer, freeing it for another one.
#[tauri::command]
#[specta::specta]
pub async fn remove_license(app: AppHandle) -> Result<LicenseStatus, String> {
    if let (Some(site), Some(key)) = (site_url(), stored_key(&app)) {
        // Best effort: offline, the slot frees itself only from the web page.
        let freed = async {
            http()?
                .post(format!("{site}/api/deactivate"))
                .json(&serde_json::json!({ "key": key, "device": crate::device::id() }))
                .send()
                .await
                .map_err(|e| e.to_string())
        };
        if let Err(e) = freed.await {
            warn!("Couldn't tell the site the license was removed: {e}");
        }
    }
    let store = store(&app).ok_or_else(|| "storage".to_string())?;
    for field in [KEY_FIELD, ACTIVATION_FIELD, CHECKED_FIELD, MOVED_FIELD] {
        store.delete(field);
    }
    store.save().map_err(|e| {
        warn!("Could not save the license store: {e}");
        "storage".to_string()
    })?;
    Ok(status(&app))
}

/// Asks the site whether the license is still on this computer, at most
/// once a day. Only a clear answer that it isn't (moved to another computer,
/// or refunded) removes the activation; no answer changes nothing.
async fn check_activation(app: &AppHandle) {
    let Some(site) = site_url() else { return };
    let (Some(key), Some(_)) = (stored_key(app), stored(app, ACTIVATION_FIELD)) else {
        return;
    };
    let Some(store) = store(app) else { return };
    let last = store
        .get(CHECKED_FIELD)
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    if now_secs().saturating_sub(last) < CHECK_EVERY_SECS {
        return;
    }
    let answer = async {
        http()
            .ok()?
            .post(format!("{site}/api/validate"))
            .json(&serde_json::json!({ "key": key, "device": crate::device::id() }))
            .send()
            .await
            .ok()?
            .json::<serde_json::Value>()
            .await
            .ok()
    }
    .await;
    let Some(answer) = answer else { return };
    store.set(CHECKED_FIELD, serde_json::json!(now_secs()));
    if answer["active"] == serde_json::json!(false) {
        let reason = answer["reason"].as_str().unwrap_or("released").to_string();
        info!("The license is no longer on this computer ({reason})");
        store.delete(ACTIVATION_FIELD);
        if reason == "refunded" {
            store.delete(KEY_FIELD);
        }
        store.set(MOVED_FIELD, serde_json::json!(reason));
    }
    if let Err(e) = store.save() {
        warn!("Could not save the license check: {e}");
    }
}

/// Checks the license now and then while the app runs.
pub fn start_activation_checks(app: &AppHandle) {
    if site_url().is_none() {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || loop {
        tauri::async_runtime::block_on(check_activation(&app));
        std::thread::sleep(std::time::Duration::from_secs(6 * 3600));
    });
}
