//! Offline license keys and the trial.
//!
//! A key is `T2M1.<payload>.<signature>`: the payload is JSON, the signature
//! is Ed25519 over the payload bytes, both base64url without padding. The app
//! carries only the public key, so it verifies keys with no server and keeps
//! working forever, which a lifetime license promises. Keys are issued by the
//! `marshmemos-license` tool (or a payment webhook running it) with the private
//! key, which never ships.

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
pub use ed25519_dalek::VerifyingKey;
use ed25519_dalek::{Signature, Verifier};
use serde::{Deserialize, Serialize};

pub const KEY_PREFIX: &str = "T2M1";
/// Prefix of an activation: the license server's proof that a license is
/// active on one device.
pub const ACTIVATION_PREFIX: &str = "T2A1";

/// What a license key says.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
pub struct LicensePayload {
    /// Payload format version.
    pub v: u8,
    /// Unique license id (an order id, for example). Used for revocation.
    pub id: String,
    pub email: String,
    #[serde(default)]
    pub name: String,
    /// "lifetime" for the one-time purchase.
    pub plan: String,
    /// Issue date, YYYY-MM-DD.
    pub issued: String,
}

/// What an activation says: this license is active on this device. Signed
/// by the license server with the same key as license keys.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ActivationPayload {
    pub v: u8,
    /// The license id.
    pub license: String,
    /// The device's hashed id.
    pub device: String,
    /// Activation date, YYYY-MM-DD.
    pub issued: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LicenseError {
    /// Not in the `T2M1.payload.signature` shape.
    Malformed,
    /// The signature doesn't match: a typo, a forged key, or a key for a
    /// different build.
    BadSignature,
    /// The payload isn't a version this app understands.
    UnsupportedVersion,
    /// The key was refunded or leaked and is listed in [`is_revoked`]'s list.
    Revoked,
    /// The app was built without a valid public key.
    NoPublicKey,
    /// An activation for another license or another device.
    WrongActivation,
}

impl LicenseError {
    pub fn as_str(self) -> &'static str {
        match self {
            LicenseError::Malformed => "malformed",
            LicenseError::BadSignature => "bad_signature",
            LicenseError::UnsupportedVersion => "unsupported_version",
            LicenseError::Revoked => "revoked",
            LicenseError::NoPublicKey => "no_public_key",
            LicenseError::WrongActivation => "wrong_activation",
        }
    }
}

/// Removes whitespace and line breaks a key picks up in emails.
pub fn normalize_key(key: &str) -> String {
    key.chars().filter(|c| !c.is_whitespace()).collect()
}

/// Parses a 64-character hex public key.
pub fn parse_public_key(hex: &str) -> Result<VerifyingKey, LicenseError> {
    let bytes = decode_hex(hex.trim()).ok_or(LicenseError::NoPublicKey)?;
    let array: [u8; 32] = bytes.try_into().map_err(|_| LicenseError::NoPublicKey)?;
    VerifyingKey::from_bytes(&array).map_err(|_| LicenseError::NoPublicKey)
}

/// Checks `key` against `public_key` and the revocation list, and returns
/// what it says.
pub fn verify(
    key: &str,
    public_key: &VerifyingKey,
    revoked_ids: &[&str],
) -> Result<LicensePayload, LicenseError> {
    let payload_bytes = open_signed(KEY_PREFIX, key, public_key)?;
    let payload: LicensePayload =
        serde_json::from_slice(&payload_bytes).map_err(|_| LicenseError::Malformed)?;
    if payload.v != 1 {
        return Err(LicenseError::UnsupportedVersion);
    }
    if is_revoked(&payload.id, revoked_ids) {
        return Err(LicenseError::Revoked);
    }
    Ok(payload)
}

/// The payload bytes of a `<prefix>.<payload>.<signature>` token, once its
/// signature checks out.
fn open_signed(
    prefix: &str,
    token: &str,
    public_key: &VerifyingKey,
) -> Result<Vec<u8>, LicenseError> {
    let token = normalize_key(token);
    let mut parts = token.split('.');
    let (Some(got_prefix), Some(payload_b64), Some(sig_b64), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return Err(LicenseError::Malformed);
    };
    if got_prefix != prefix {
        return Err(LicenseError::Malformed);
    }
    let payload_bytes = URL_SAFE_NO_PAD
        .decode(payload_b64)
        .map_err(|_| LicenseError::Malformed)?;
    let sig_bytes = URL_SAFE_NO_PAD
        .decode(sig_b64)
        .map_err(|_| LicenseError::Malformed)?;
    let signature = Signature::from_slice(&sig_bytes).map_err(|_| LicenseError::Malformed)?;
    public_key
        .verify(&payload_bytes, &signature)
        .map_err(|_| LicenseError::BadSignature)?;
    Ok(payload_bytes)
}

/// Checks an activation from the license server: signed with the license
/// key, for `license_id`, on `device`.
pub fn verify_activation(
    token: &str,
    public_key: &VerifyingKey,
    license_id: &str,
    device: &str,
) -> Result<ActivationPayload, LicenseError> {
    let bytes = open_signed(ACTIVATION_PREFIX, token, public_key)?;
    let payload: ActivationPayload =
        serde_json::from_slice(&bytes).map_err(|_| LicenseError::Malformed)?;
    if payload.v != 1 {
        return Err(LicenseError::UnsupportedVersion);
    }
    if payload.license != license_id || payload.device != device {
        return Err(LicenseError::WrongActivation);
    }
    Ok(payload)
}

/// Whether a license must also be activated on this device.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DeviceCheck<'a> {
    /// Builds without a license server: a valid key is enough.
    Off,
    /// The key counts only with an activation for this device.
    On {
        activation: Option<&'a str>,
        device: &'a str,
    },
}

pub fn is_revoked(id: &str, revoked_ids: &[&str]) -> bool {
    revoked_ids.iter().any(|r| r.eq_ignore_ascii_case(id))
}

/// Seconds in a day.
const DAY: u64 = 86_400;

/// Days of trial left, rounded up, given when the trial started. A clock set
/// before the start date counts as the first day.
pub fn trial_days_left(started_at: u64, now: u64, trial_days: u32) -> u32 {
    let total = u64::from(trial_days) * DAY;
    let elapsed = now.saturating_sub(started_at);
    if elapsed >= total {
        0
    } else {
        (total - elapsed).div_ceil(DAY) as u32
    }
}

/// What the user may use.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Entitlement {
    Licensed { license: LicensePayload },
    Trial { days_left: u32 },
    Expired,
}

impl Entitlement {
    /// Whether Pro features (AI cleanup, styles, command mode, snippets) are on.
    pub fn pro(&self) -> bool {
        !matches!(self, Entitlement::Expired)
    }

    /// Works out the entitlement from a stored key (if any), its activation
    /// on this device where one is needed, and the trial.
    pub fn resolve(
        stored_key: Option<&str>,
        public_key: Option<&VerifyingKey>,
        revoked_ids: &[&str],
        device_check: DeviceCheck<'_>,
        trial_started_at: u64,
        now: u64,
        trial_days: u32,
    ) -> Self {
        if let (Some(key), Some(pk)) = (stored_key.filter(|k| !k.trim().is_empty()), public_key) {
            if let Ok(license) = verify(key, pk, revoked_ids) {
                let active_here = match device_check {
                    DeviceCheck::Off => true,
                    DeviceCheck::On { activation, device } => activation
                        .is_some_and(|a| verify_activation(a, pk, &license.id, device).is_ok()),
                };
                if active_here {
                    return Entitlement::Licensed { license };
                }
            }
        }
        match trial_days_left(trial_started_at, now, trial_days) {
            0 => Entitlement::Expired,
            days_left => Entitlement::Trial { days_left },
        }
    }
}

fn decode_hex(hex: &str) -> Option<Vec<u8>> {
    if !hex.len().is_multiple_of(2) {
        return None;
    }
    (0..hex.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(hex.get(i..i + 2)?, 16).ok())
        .collect()
}

pub fn encode_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// Key issuing, for the license tool only.
#[cfg(feature = "issue")]
pub mod issue {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    /// A new random keypair as (secret hex, public hex).
    pub fn generate_keypair() -> (String, String) {
        let signing = SigningKey::generate(&mut rand_core::OsRng);
        (
            encode_hex(&signing.to_bytes()),
            encode_hex(signing.verifying_key().as_bytes()),
        )
    }

    pub fn parse_secret_key(hex: &str) -> Option<SigningKey> {
        let bytes: [u8; 32] = decode_hex(hex.trim())?.try_into().ok()?;
        Some(SigningKey::from_bytes(&bytes))
    }

    /// Signs `payload` into a license key.
    pub fn issue(payload: &LicensePayload, secret: &SigningKey) -> String {
        signed(
            KEY_PREFIX,
            &serde_json::to_vec(payload).expect("payload serializes"),
            secret,
        )
    }

    /// Signs an activation, as the license server does.
    pub fn issue_activation(payload: &ActivationPayload, secret: &SigningKey) -> String {
        signed(
            ACTIVATION_PREFIX,
            &serde_json::to_vec(payload).expect("payload serializes"),
            secret,
        )
    }

    fn signed(prefix: &str, json: &[u8], secret: &SigningKey) -> String {
        format!(
            "{prefix}.{}.{}",
            URL_SAFE_NO_PAD.encode(json),
            URL_SAFE_NO_PAD.encode(secret.sign(json).to_bytes())
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    fn keypair() -> SigningKey {
        SigningKey::generate(&mut rand_core::OsRng)
    }

    fn payload() -> LicensePayload {
        LicensePayload {
            v: 1,
            id: "order_123".into(),
            email: "buyer@example.com".into(),
            name: "Sam".into(),
            plan: "lifetime".into(),
            issued: "2026-11-27".into(),
        }
    }

    fn sign(payload: &LicensePayload, key: &SigningKey) -> String {
        let json = serde_json::to_vec(payload).unwrap();
        format!(
            "{KEY_PREFIX}.{}.{}",
            URL_SAFE_NO_PAD.encode(&json),
            URL_SAFE_NO_PAD.encode(key.sign(&json).to_bytes())
        )
    }

    #[test]
    fn valid_keys_verify_even_with_whitespace() {
        let secret = keypair();
        let key = sign(&payload(), &secret);
        let wrapped = format!("  {}\n{}  ", &key[..20], &key[20..]);
        let got = verify(&wrapped, &secret.verifying_key(), &[]).unwrap();
        assert_eq!(got, payload());
    }

    #[test]
    fn keys_from_another_keypair_fail() {
        let key = sign(&payload(), &keypair());
        assert_eq!(
            verify(&key, &keypair().verifying_key(), &[]),
            Err(LicenseError::BadSignature)
        );
    }

    #[test]
    fn tampered_payloads_fail() {
        let secret = keypair();
        let key = sign(&payload(), &secret);
        let mut forged = payload();
        forged.email = "someone@else.com".into();
        let forged_payload = URL_SAFE_NO_PAD.encode(serde_json::to_vec(&forged).unwrap());
        let sig = key.rsplit('.').next().unwrap();
        let forged_key = format!("{KEY_PREFIX}.{forged_payload}.{sig}");
        assert_eq!(
            verify(&forged_key, &secret.verifying_key(), &[]),
            Err(LicenseError::BadSignature)
        );
    }

    #[test]
    fn malformed_and_revoked_keys_fail() {
        let secret = keypair();
        let pk = secret.verifying_key();
        for bad in [
            "",
            "hello",
            "T2M1.abc",
            "T2M0.a.b",
            "T2M1.!!.??",
            "T2M1.a.b.c",
        ] {
            assert_eq!(verify(bad, &pk, &[]), Err(LicenseError::Malformed), "{bad}");
        }
        let key = sign(&payload(), &secret);
        assert_eq!(
            verify(&key, &pk, &["ORDER_123"]),
            Err(LicenseError::Revoked)
        );
    }

    #[test]
    fn public_keys_parse_from_hex() {
        let secret = keypair();
        let hex = encode_hex(secret.verifying_key().as_bytes());
        assert_eq!(parse_public_key(&hex).unwrap(), secret.verifying_key());
        assert_eq!(parse_public_key("abc"), Err(LicenseError::NoPublicKey));
        assert_eq!(parse_public_key(""), Err(LicenseError::NoPublicKey));
    }

    #[test]
    fn trial_counts_down() {
        let start = 1_000_000;
        assert_eq!(trial_days_left(start, start, 14), 14);
        assert_eq!(trial_days_left(start, start + 1, 14), 14);
        assert_eq!(trial_days_left(start, start + DAY, 14), 13);
        assert_eq!(trial_days_left(start, start + 14 * DAY - 1, 14), 1);
        assert_eq!(trial_days_left(start, start + 14 * DAY, 14), 0);
        assert_eq!(trial_days_left(start, start - 5 * DAY, 14), 14);
    }

    #[test]
    fn entitlement_prefers_a_valid_license() {
        let secret = keypair();
        let pk = secret.verifying_key();
        let key = sign(&payload(), &secret);
        let now = 10 * DAY;
        let off = DeviceCheck::Off;
        let licensed = Entitlement::resolve(Some(&key), Some(&pk), &[], off, 0, now, 7);
        assert!(matches!(licensed, Entitlement::Licensed { .. }));
        assert!(licensed.pro());

        let trial = Entitlement::resolve(Some("junk"), Some(&pk), &[], off, now - DAY, now, 7);
        assert_eq!(trial, Entitlement::Trial { days_left: 6 });

        let expired = Entitlement::resolve(None, Some(&pk), &[], off, 0, now, 7);
        assert_eq!(expired, Entitlement::Expired);
        assert!(!expired.pro());
    }

    fn activation(license: &str, device: &str, key: &SigningKey) -> String {
        let json = serde_json::to_vec(&ActivationPayload {
            v: 1,
            license: license.into(),
            device: device.into(),
            issued: "2026-12-02".into(),
        })
        .unwrap();
        format!(
            "{ACTIVATION_PREFIX}.{}.{}",
            URL_SAFE_NO_PAD.encode(&json),
            URL_SAFE_NO_PAD.encode(key.sign(&json).to_bytes())
        )
    }

    #[test]
    fn activations_hold_only_for_their_license_and_device() {
        let secret = keypair();
        let pk = secret.verifying_key();
        let token = activation("order_123", "device-a", &secret);
        assert_eq!(
            verify_activation(&token, &pk, "order_123", "device-a")
                .unwrap()
                .device,
            "device-a"
        );
        assert_eq!(
            verify_activation(&token, &pk, "order_123", "device-b"),
            Err(LicenseError::WrongActivation)
        );
        assert_eq!(
            verify_activation(&token, &pk, "order_999", "device-a"),
            Err(LicenseError::WrongActivation)
        );
        let forged = activation("order_123", "device-a", &keypair());
        assert_eq!(
            verify_activation(&forged, &pk, "order_123", "device-a"),
            Err(LicenseError::BadSignature)
        );
        // A license key isn't an activation, and the other way round.
        let key = sign(&payload(), &secret);
        assert_eq!(
            verify_activation(&key, &pk, "order_123", "device-a"),
            Err(LicenseError::Malformed)
        );
        assert_eq!(verify(&token, &pk, &[]), Err(LicenseError::Malformed));
    }

    #[test]
    fn with_a_license_server_a_key_needs_this_devices_activation() {
        let secret = keypair();
        let pk = secret.verifying_key();
        let key = sign(&payload(), &secret);
        let now = 30 * DAY;
        let here = activation("order_123", "device-a", &secret);
        let resolve = |activation: Option<&str>| {
            Entitlement::resolve(
                Some(&key),
                Some(&pk),
                &[],
                DeviceCheck::On {
                    activation,
                    device: "device-a",
                },
                0,
                now,
                14,
            )
        };
        assert!(matches!(resolve(Some(&here)), Entitlement::Licensed { .. }));
        assert_eq!(
            resolve(None),
            Entitlement::Expired,
            "a key alone isn't enough"
        );
        let elsewhere = activation("order_123", "device-b", &secret);
        assert_eq!(resolve(Some(&elsewhere)), Entitlement::Expired);
    }
}
