// License keys and device activations, signed with the Marshmemos license key.
//
// A license key is `T2M1.<payload>.<signature>` and an activation is
// `T2A1.<payload>.<signature>`: JSON payloads, Ed25519 signatures, both
// base64url without padding. The app checks both offline with the public key
// compiled into release builds (crates/marshmemos-core/src/license.rs).

import { createPrivateKey, createPublicKey, sign, verify } from "node:crypto";

export const KEY_PREFIX = "T2M1";
export const ACTIVATION_PREFIX = "T2A1";

/** PKCS#8 wrapper for a raw 32-byte Ed25519 seed (RFC 8410). */
const PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
/** SPKI wrapper for a raw 32-byte Ed25519 public key. */
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

/** The signing key from the 64-hex secret `marshmemos-license keygen` prints. */
export function signingKey(secretHex) {
  const clean = String(secretHex ?? "").trim();
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error("LICENSE_SECRET_KEY must be 64 hex characters");
  }
  return createPrivateKey({
    key: Buffer.concat([PKCS8_PREFIX, Buffer.from(clean, "hex")]),
    format: "der",
    type: "pkcs8",
  });
}

/** The public key, as the 64-hex string the app is built with. */
export function publicKeyHex(privateKey) {
  const spki = createPublicKey(privateKey).export({ format: "der", type: "spki" });
  return spki.subarray(-32).toString("hex");
}

function verifyingKey(privateKey) {
  return createPublicKey(privateKey);
}

function signed(prefix, payload, privateKey) {
  const bytes = Buffer.from(JSON.stringify(payload));
  const signature = sign(null, bytes, privateKey);
  return `${prefix}.${b64url(bytes)}.${b64url(signature)}`;
}

function opened(prefix, token, privateKey) {
  const parts = String(token ?? "")
    .replace(/\s+/g, "")
    .split(".");
  if (parts.length !== 3 || parts[0] !== prefix) return null;
  let bytes;
  let signature;
  try {
    bytes = Buffer.from(parts[1], "base64url");
    signature = Buffer.from(parts[2], "base64url");
  } catch {
    return null;
  }
  if (signature.length !== 64 || !verify(null, bytes, verifyingKey(privateKey), signature)) {
    return null;
  }
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    return null;
  }
}

/** YYYY-MM-DD (UTC). */
export const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * A license key for a purchase. The payload matches `LicensePayload` in
 * marshmemos-core; Ed25519 is deterministic, so the same purchase always gets
 * the same key.
 */
export function issueKey(privateKey, { id, email, name = "", issued }) {
  return signed(KEY_PREFIX, { v: 1, id, email, name, plan: "lifetime", issued }, privateKey);
}

/** The payload of a key this server signed, or null. */
export function readKey(privateKey, key) {
  const payload = opened(KEY_PREFIX, key, privateKey);
  return payload && payload.v === 1 && typeof payload.id === "string" ? payload : null;
}

/** Proof that `license` is active on `device` (a hashed device id). */
export function issueActivation(privateKey, { license, device, issued }) {
  return signed(ACTIVATION_PREFIX, { v: 1, license, device, issued }, privateKey);
}

export function readActivation(privateKey, token) {
  const payload = opened(ACTIVATION_PREFIX, token, privateKey);
  return payload && payload.v === 1 ? payload : null;
}

/** A license key with the spaces and line breaks a copy may add taken out. */
export const normalizeKey = (key) => String(key ?? "").replace(/\s+/g, "");

export { SPKI_PREFIX };
