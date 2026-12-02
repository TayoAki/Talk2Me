// The site and license API end to end, with Stripe and GitHub faked:
//   node --test site/test/*.test.mjs
// Set TEST_DATABASE_URL to run it against Postgres (its tables are dropped
// first) instead of the in-memory store.
// With the license tool built, keys and activations are also checked by the
// app's own verifier: (cd app/src-tauri && cargo build -p marshmemos-license)

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import { issueKey, publicKeyHex, readActivation, signingKey } from "../src/license.js";
import { memoryStore, postgresStore } from "../src/store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.resolve(here, "../../app/src-tauri/target/debug/marshmemos-license");
const WEBHOOK_SECRET = "whsec_test_secret";
const DEVICE_A = "a".repeat(64);
const DEVICE_B = "b".repeat(64);

const key = signingKey(randomBytes(32).toString("hex"));
const TEST_DB = process.env.TEST_DATABASE_URL;
const store = TEST_DB ? await postgresStore(TEST_DB) : memoryStore();
const sessions = new Map();
const checkouts = [];
const emails = [];
let clock = Date.parse("2026-12-02T12:00:00Z");

const stripe = {
  createCheckout: async (args) => {
    checkouts.push(args);
    return { id: "cs_test_new", url: "https://checkout.stripe.com/c/pay/cs_test_new" };
  },
  session: async (id) => {
    if (!sessions.has(id)) throw Object.assign(new Error("No such session"), { status: 404 });
    return sessions.get(id);
  },
  price: async () => ({ unit_amount: 1000, currency: "usd" }),
};
const releases = {
  url: async (p) =>
    p === "mac-arm"
      ? "https://github.com/x/releases/download/v1/Marshmemos_1.0.0_aarch64.dmg"
      : null,
  summary: async () => ({ version: "v1.0.0", available: { "mac-arm": true, windows: false } }),
};
const email = {
  sendKey: async (m) => emails.push({ kind: "key", ...m }),
  sendKeys: async (m) => emails.push({ kind: "keys", ...m }),
};

let server;
let base;
before(async () => {
  if (TEST_DB) {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: TEST_DB });
    await client.connect();
    await client.query("drop table if exists releases, activations, licenses");
    await client.end();
  }
  await store.init();
  const handle = createApp({
    store,
    stripe,
    signingKey: key,
    releases,
    email,
    now: () => clock,
    config: {
      priceId: "price_123",
      webhookSecret: WEBHOOK_SECRET,
      publicUrl: "https://marshmemos.test",
      supportEmail: "help@marshmemos.test",
    },
  });
  server = createServer(handle);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.close();
  await store.end?.();
});

const paidSession = (id, extra = {}) => ({
  object: "checkout.session",
  id,
  status: "complete",
  payment_status: "paid",
  created: Math.floor(clock / 1000),
  payment_intent: `pi_${id}`,
  metadata: { product: "marshmemos" },
  customer_details: { email: "buyer@example.com", name: "Ana Buyer" },
  ...extra,
});

const webhook = (event, secret = WEBHOOK_SECRET) => {
  const body = JSON.stringify(event);
  const t = Math.floor(clock / 1000);
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return fetch(`${base}/api/stripe/webhook`, {
    method: "POST",
    headers: { "Stripe-Signature": `t=${t},v1=${v1}`, "Content-Type": "application/json" },
    body,
  });
};
const post = async (p, body) => {
  const r = await fetch(`${base}${p}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
};
const appVerify = (args) => JSON.parse(execFileSync(cli, args, { encoding: "utf8" }));

test("the home page shows the price from Stripe and a buy button", async () => {
  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /Buy for \$10/);
  assert.match(html, /<form method="post" action="\/buy">/);
});

test("buying opens Stripe Checkout for the price, coming back to the thanks page", async () => {
  const r = await fetch(`${base}/buy`, { method: "POST", redirect: "manual" });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "https://checkout.stripe.com/c/pay/cs_test_new");
  assert.equal(checkouts[0].price, "price_123");
  assert.equal(
    checkouts[0].successUrl,
    "https://marshmemos.test/thanks?session_id={CHECKOUT_SESSION_ID}",
  );
});

test("a webhook with a wrong signature is refused", async () => {
  const r = await webhook(
    { type: "checkout.session.completed", data: { object: paidSession("cs_test_x") } },
    "whsec_wrong",
  );
  assert.equal(r.status, 400);
  assert.equal(await store.license("cs_test_x"), null);
});

test("a paid checkout issues one license, however often Stripe sends it", async () => {
  const event = {
    type: "checkout.session.completed",
    data: { object: paidSession("cs_test_paid1") },
  };
  assert.equal((await webhook(event)).status, 200);
  assert.equal((await webhook(event)).status, 200);
  const license = await store.license("cs_test_paid1");
  assert.equal(license.email, "buyer@example.com");
  assert.equal(
    emails.filter((e) => e.to === "buyer@example.com").length,
    1,
    "one email with the key",
  );
  if (existsSync(cli)) {
    const payload = appVerify(["verify", "--public-key", publicKeyHex(key), license.key]);
    assert.equal(payload.id, "cs_test_paid1");
  }
});

test("the thanks page shows the key, even before the webhook arrives", async () => {
  sessions.set(
    "cs_test_early",
    paidSession("cs_test_early", { customer_details: { email: "early@example.com" } }),
  );
  const html = await (await fetch(`${base}/thanks?session_id=cs_test_early`)).text();
  const license = await store.license("cs_test_early");
  assert.ok(license);
  assert.ok(html.includes(license.key));
  const again = await (await fetch(`${base}/thanks?session_id=cs_test_early`)).text();
  assert.ok(again.includes(license.key), "the same key on every visit");
});

test("an unpaid session gets no key", async () => {
  sessions.set(
    "cs_test_open",
    paidSession("cs_test_open", { status: "open", payment_status: "unpaid" }),
  );
  const r = await fetch(`${base}/thanks?session_id=cs_test_open`);
  assert.equal(r.status, 402);
  assert.equal(await store.license("cs_test_open"), null);
});

test("a license activates on one device and refuses a second", async () => {
  const { key: licenseKey } = await store.license("cs_test_paid1");
  const first = await post("/api/activate", {
    key: licenseKey,
    device: DEVICE_A,
    device_name: "Ana's MacBook",
    platform: "macos",
  });
  assert.equal(first.status, 200);
  const activation = readActivation(key, first.data.activation);
  assert.deepEqual([activation.license, activation.device], ["cs_test_paid1", DEVICE_A]);
  if (existsSync(cli)) {
    const checked = appVerify([
      "verify-activation",
      "--public-key",
      publicKeyHex(key),
      "--license",
      "cs_test_paid1",
      "--device",
      DEVICE_A,
      first.data.activation,
    ]);
    assert.equal(checked.license, "cs_test_paid1");
  }

  const again = await post("/api/activate", {
    key: licenseKey,
    device: DEVICE_A,
    device_name: "Ana's MacBook",
    platform: "macos",
  });
  assert.equal(again.status, 200, "the same device can activate again");

  const second = await post("/api/activate", {
    key: licenseKey,
    device: DEVICE_B,
    device_name: "Work PC",
    platform: "windows",
  });
  assert.equal(second.status, 409);
  assert.equal(second.data.error, "other_device");
  assert.equal(second.data.device_name, "Ana's MacBook");

  assert.deepEqual((await post("/api/validate", { key: licenseKey, device: DEVICE_A })).data, {
    active: true,
  });
  assert.deepEqual((await post("/api/validate", { key: licenseKey, device: DEVICE_B })).data, {
    active: false,
    reason: "released",
  });
});

test("a key that isn't ours, or a bad device id, is refused", async () => {
  const other = signingKey(randomBytes(32).toString("hex"));
  const forged = issueKey(other, { id: "x", email: "x@example.com", issued: "2026-12-02" });
  assert.equal(
    (await post("/api/activate", { key: forged, device: DEVICE_A })).data.error,
    "invalid_key",
  );
  const { key: licenseKey } = await store.license("cs_test_paid1");
  assert.equal(
    (await post("/api/activate", { key: licenseKey, device: "not-a-hash" })).data.error,
    "invalid_device",
  );
});

test("releasing from the Manage page moves the license, a few times a month", async () => {
  const { key: licenseKey } = await store.license("cs_test_paid1");
  const view = await post("/api/manage", { key: licenseKey });
  assert.equal(view.data.email, "b••••@example.com");
  assert.equal(view.data.activation.device_name, "Ana's MacBook");
  assert.equal(view.data.moves_left, 3);

  assert.equal((await post("/api/release", { key: licenseKey })).data.released, true);
  assert.equal(
    (
      await post("/api/activate", {
        key: licenseKey,
        device: DEVICE_B,
        device_name: "Work PC",
        platform: "windows",
      })
    ).status,
    200,
  );
  assert.deepEqual((await post("/api/validate", { key: licenseKey, device: DEVICE_A })).data, {
    active: false,
    reason: "released",
  });

  // Two more moves, then the month's moves are used up.
  for (const device of [DEVICE_A, DEVICE_B]) {
    assert.equal((await post("/api/release", { key: licenseKey })).status, 200);
    assert.equal((await post("/api/activate", { key: licenseKey, device })).status, 200);
  }
  assert.equal((await post("/api/manage", { key: licenseKey })).data.moves_left, 0);
  assert.equal((await post("/api/release", { key: licenseKey })).status, 429);

  clock += 31 * 86_400_000;
  assert.equal(
    (await post("/api/release", { key: licenseKey })).status,
    200,
    "a month later it can move again",
  );
});

test("removing the license in the app frees the device", async () => {
  sessions.set("cs_test_paid2", paidSession("cs_test_paid2"));
  await fetch(`${base}/thanks?session_id=cs_test_paid2`);
  const { key: licenseKey } = await store.license("cs_test_paid2");
  await post("/api/activate", { key: licenseKey, device: DEVICE_A });
  await post("/api/deactivate", { key: licenseKey, device: DEVICE_B });
  assert.ok(await store.activation("cs_test_paid2"), "another device can't free it");
  await post("/api/deactivate", { key: licenseKey, device: DEVICE_A });
  assert.equal(await store.activation("cs_test_paid2"), null);
});

test("a refund stops the license", async () => {
  sessions.set("cs_test_refund", paidSession("cs_test_refund"));
  await fetch(`${base}/thanks?session_id=cs_test_refund`);
  const { key: licenseKey } = await store.license("cs_test_refund");
  await post("/api/activate", { key: licenseKey, device: DEVICE_A });
  await webhook({
    type: "charge.refunded",
    data: { object: { refunded: true, payment_intent: "pi_cs_test_refund" } },
  });
  assert.deepEqual((await post("/api/validate", { key: licenseKey, device: DEVICE_A })).data, {
    active: false,
    reason: "refunded",
  });
  assert.equal(
    (await post("/api/activate", { key: licenseKey, device: DEVICE_B })).data.error,
    "refunded",
  );
});

test("a key issued by hand activates too", async () => {
  const manual = issueKey(key, {
    id: "manual-0001",
    email: "friend@example.com",
    issued: "2026-12-02",
  });
  assert.equal((await post("/api/activate", { key: manual, device: DEVICE_A })).status, 200);
  assert.ok(await store.license("manual-0001"));
});

test("download links go to the latest release's installer", async () => {
  const mac = await fetch(`${base}/download/mac-arm`, { redirect: "manual" });
  assert.equal(mac.status, 302);
  assert.match(mac.headers.get("location"), /aarch64\.dmg$/);
  const win = await fetch(`${base}/download/windows`, { redirect: "manual" });
  assert.equal(win.headers.get("location"), "/download?soon=windows");
  assert.equal(
    (await (await fetch(`${base}/download`)).text()).includes("Download Marshmemos"),
    true,
  );
});

test("a lost key is emailed to its buyer, and the form says nothing either way", async () => {
  const before = emails.length;
  assert.deepEqual((await post("/api/recover", { email: "BUYER@example.com" })).data, {
    sent: true,
  });
  assert.equal(emails.length, before + 1);
  assert.equal(emails.at(-1).kind, "keys");
  assert.deepEqual((await post("/api/recover", { email: "nobody@example.com" })).data, {
    sent: true,
  });
  assert.equal(emails.length, before + 1);
});

test("pages carry no inline script or style, so the content policy holds", async () => {
  for (const p of [
    "/",
    "/download",
    "/manage",
    "/privacy",
    "/terms",
    "/thanks?session_id=cs_test_early",
  ]) {
    const r = await fetch(`${base}${p}`);
    const html = await r.text();
    assert.match(r.headers.get("content-security-policy"), /script-src 'self'/);
    assert.doesNotMatch(html, /<script>(?!<\/script>)|\sstyle="|\son[a-z]+="/i, p);
  }
});
