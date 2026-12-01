// Marshmemos license claim page: a Cloudflare Worker with no dependencies.
//
// Sell with a Stripe Payment Link whose "after payment" redirect is
//   https://<worker>/claim?session_id={CHECKOUT_SESSION_ID}
// The Worker asks Stripe whether that Checkout Session is paid, then signs a
// license key for it with the Marshmemos private key and shows it to the buyer.
// Ed25519 signatures are deterministic and the payload only uses fields of the
// session, so revisiting the link shows the same key: nothing is stored.
//
// Secrets (wrangler secret put ...):
//   LICENSE_SECRET_KEY  64 hex chars, from `marshmemos-license keygen`
//   STRIPE_SECRET_KEY   a restricted key with read access to Checkout Sessions
// Optional variables:
//   PAYMENT_LINK_ID     only accept sessions from this Payment Link (plink_...)
//   PRODUCT_NAME        shown on the page (default "Marshmemos")
//   DOWNLOAD_URL        link to the installers

const KEY_PREFIX = "T2M1";

/** PKCS#8 wrapper for a raw 32-byte Ed25519 seed (RFC 8410). */
const PKCS8_ED25519_PREFIX = new Uint8Array([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);

export function hexToBytes(hex) {
  const clean = hex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error("LICENSE_SECRET_KEY must be 64 hex characters");
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function base64url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function importSigningKey(secretHex) {
  const seed = hexToBytes(secretHex);
  const der = new Uint8Array(PKCS8_ED25519_PREFIX.length + seed.length);
  der.set(PKCS8_ED25519_PREFIX);
  der.set(seed, PKCS8_ED25519_PREFIX.length);
  return crypto.subtle.importKey("pkcs8", der, { name: "Ed25519" }, false, ["sign"]);
}

/**
 * Signs a license payload into a key the app accepts. The payload shape must
 * match `LicensePayload` in crates/marshmemos-core/src/license.rs.
 */
export async function issueKey(secretHex, { id, email, name = "", plan = "lifetime", issued }) {
  const payload = { v: 1, id, email, name, plan, issued };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const key = await importSigningKey(secretHex);
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, key, bytes));
  return `${KEY_PREFIX}.${base64url(bytes)}.${base64url(signature)}`;
}

/** YYYY-MM-DD (UTC) for a Unix timestamp in seconds. */
export function isoDate(unixSeconds) {
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
}

/** Whether a Checkout Session entitles its buyer to a key. */
export function sessionIsPaid(session, paymentLinkId) {
  if (!session || session.object !== "checkout.session") return false;
  if (session.status !== "complete") return false;
  if (!["paid", "no_payment_required"].includes(session.payment_status)) return false;
  if (paymentLinkId && session.payment_link !== paymentLinkId) return false;
  return true;
}

async function fetchSession(sessionId, stripeKey) {
  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    { headers: { Authorization: `Bearer ${stripeKey}` } },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Stripe answered ${response.status}`);
  return response.json();
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

function page(title, body, status = 200) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light dark; --accent: #5b5bf6; }
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 36rem; margin: 3rem auto; padding: 0 1rem; }
  h1 { font-size: 1.5rem; }
  textarea { width: 100%; height: 7rem; font: 13px/1.4 ui-monospace, monospace; padding: .75rem;
             border-radius: .5rem; border: 1px solid #8884; box-sizing: border-box; word-break: break-all; }
  button, a.button { background: var(--accent); color: white; border: 0; border-radius: .5rem;
             padding: .6rem 1rem; font: inherit; cursor: pointer; text-decoration: none; display: inline-block; }
  .muted { opacity: .7; font-size: .9rem; }
</style></head><body>${body}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
    },
  });
}

async function claim(url, env) {
  const product = env.PRODUCT_NAME || "Marshmemos";
  const sessionId = url.searchParams.get("session_id") || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    return page("Link not valid", `<h1>This link isn't valid</h1>
      <p>Open the link from your purchase confirmation, or contact support with your receipt.</p>`, 400);
  }
  let session;
  try {
    session = await fetchSession(sessionId, env.STRIPE_SECRET_KEY);
  } catch (e) {
    return page("Try again", `<h1>We couldn't check your purchase</h1>
      <p>Please reload this page in a minute.</p><p class="muted">${escapeHtml(e.message)}</p>`, 502);
  }
  if (!sessionIsPaid(session, env.PAYMENT_LINK_ID)) {
    return page("Not paid yet", `<h1>We can't find a completed purchase for this link</h1>
      <p>If you just paid, reload this page in a minute. Otherwise contact support with your receipt.</p>`, 402);
  }
  const details = session.customer_details || {};
  const key = await issueKey(env.LICENSE_SECRET_KEY, {
    id: session.id,
    email: details.email || session.customer_email || "",
    name: details.name || "",
    issued: isoDate(session.created),
  });
  const download = env.DOWNLOAD_URL
    ? `<p><a class="button" href="${escapeHtml(env.DOWNLOAD_URL)}">Download ${escapeHtml(product)}</a></p>`
    : "";
  return page(`${product} license`, `<h1>Thanks for buying ${escapeHtml(product)}!</h1>
    <p>Here is your lifetime license key. In ${escapeHtml(product)}, open <b>Settings → License</b>, paste it and choose <b>Activate</b>.</p>
    <textarea id="key" readonly>${escapeHtml(key)}</textarea>
    <p><button onclick="navigator.clipboard.writeText(document.getElementById('key').value);this.textContent='Copied'">Copy key</button></p>
    ${download}
    <p class="muted">Bookmark this page: it shows the same key every time. Licensed to ${escapeHtml(details.email || "you")}.</p>`);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
    if (url.pathname === "/health") return new Response("ok");
    if (url.pathname === "/claim") return claim(url, env);
    return new Response("Not found", { status: 404 });
  },
};
