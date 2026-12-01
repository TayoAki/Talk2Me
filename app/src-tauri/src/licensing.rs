//! Marshmemos' license key and trial.
//!
//! The key and the trial start date live in their own store, apart from
//! settings, so resetting settings doesn't touch either. Keys are verified
//! offline against the public key compiled into release builds
//! (`MARSHMEMOS_LICENSE_PUBLIC_KEY`); see `crates/marshmemos-core/src/license.rs`.

use crate::notices::{self, Notice, NoticeCode, NoticeSource};
use log::{info, warn};
use marshmemos_core::license::{self, Entitlement};
use serde::{Deserialize, Serialize};
use specta::Type;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_store::StoreExt;

const LICENSE_STORE_PATH: &str = "license_store.json";
const KEY_FIELD: &str = "license_key";
const TRIAL_FIELD: &str = "trial_started_at";

/// Length of the free trial of Pro features.
pub const TRIAL_DAYS: u32 = 14;

/// License ids of refunded or leaked keys. Add an id and ship an update to
/// revoke a key.
const REVOKED_IDS: &[&str] = &[];

/// Where "Buy" goes. Set `MARSHMEMOS_BUY_URL` when building releases.
pub const BUY_URL: &str = match option_env!("MARSHMEMOS_BUY_URL") {
    Some(url) => url,
    None => "https://github.com/TayoAki/Talk2Me#buy",
};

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

fn stored_key(app: &AppHandle) -> Option<String> {
    store(app)?
        .get(KEY_FIELD)
        .and_then(|v| v.as_str().map(str::to_string))
}

/// What this install may use right now.
pub fn entitlement(app: &AppHandle) -> Entitlement {
    let key = stored_key(app);
    Entitlement::resolve(
        key.as_deref(),
        public_key().as_ref(),
        REVOKED_IDS,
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
}

fn status(app: &AppHandle) -> LicenseStatus {
    LicenseStatus {
        entitlement: entitlement(app),
        trial_days: TRIAL_DAYS,
        buy_url: BUY_URL.to_string(),
        accepts_keys: public_key().is_some(),
    }
}

#[tauri::command]
#[specta::specta]
pub fn get_license_status(app: AppHandle) -> LicenseStatus {
    status(&app)
}

/// Checks and saves a license key. The error is a code the frontend
/// translates: `malformed`, `bad_signature`, `unsupported_version`,
/// `revoked`, `no_public_key` or `storage`.
#[tauri::command]
#[specta::specta]
pub fn activate_license(app: AppHandle, key: String) -> Result<LicenseStatus, String> {
    let public_key = public_key().ok_or_else(|| "no_public_key".to_string())?;
    let normalized = license::normalize_key(&key);
    let payload = license::verify(&normalized, &public_key, REVOKED_IDS)
        .map_err(|e| e.as_str().to_string())?;
    let store = store(&app).ok_or_else(|| "storage".to_string())?;
    store.set(KEY_FIELD, serde_json::json!(normalized));
    store.save().map_err(|e| {
        warn!("Could not save the license key: {e}");
        "storage".to_string()
    })?;
    info!("License {} activated", payload.id);
    TRIAL_NOTICE_SHOWN.store(false, Ordering::SeqCst);
    Ok(status(&app))
}

#[tauri::command]
#[specta::specta]
pub fn remove_license(app: AppHandle) -> Result<LicenseStatus, String> {
    let store = store(&app).ok_or_else(|| "storage".to_string())?;
    store.delete(KEY_FIELD);
    store.save().map_err(|e| {
        warn!("Could not save the license store: {e}");
        "storage".to_string()
    })?;
    Ok(status(&app))
}
