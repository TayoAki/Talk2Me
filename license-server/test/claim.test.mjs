// End-to-end check of the claim Worker against the app's own verifier:
//   node --test license-server/test/claim.test.mjs
// Needs the license tool built: (cd app/src-tauri && cargo build -p marshmemos-license)

import { test } from "node:test";
import assert from "node:assert/strict";
import { createPrivateKey, createPublicKey, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import worker, { issueKey, sessionIsPaid, isoDate } from "../src/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.resolve(here, "../../app/src-tauri/target/debug/marshmemos-license");

function keypair() {
  const seed = randomBytes(32);
  const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), seed]);
  const spki = createPublicKey(createPrivateKey({ key: der, format: "der", type: "pkcs8" })).export({
    format: "der",
    type: "spki",
  });
  return { secret: seed.toString("hex"), public: spki.subarray(-32).toString("hex") };
}

function verifyWithApp(publicHex, key) {
  return JSON.parse(execFileSync(cli, ["verify", "--public-key", publicHex, key], { encoding: "utf8" }));
}

const paidSession = {
  object: "checkout.session",
  id: "cs_test_a1B2c3",
  status: "complete",
  payment_status: "paid",
  payment_link: "plink_123",
  created: 1_795_000_000,
  customer_details: { email: "buyer@example.com", name: "Ana <b>" },
};

test("keys from the Worker verify in the app", { skip: !existsSync(cli) && "license tool not built" }, async () => {
  const kp = keypair();
  const key = await issueKey(kp.secret, {
    id: "cs_test_1",
    email: "a@b.com",
    name: "Ana",
    issued: "2026-11-27",
  });
  assert.deepEqual(verifyWithApp(kp.public, key), {
    v: 1,
    id: "cs_test_1",
    email: "a@b.com",
    name: "Ana",
    plan: "lifetime",
    issued: "2026-11-27",
  });
  // Signing is deterministic, so a revisit gets the same key.
  assert.equal(await issueKey(kp.secret, { id: "cs_test_1", email: "a@b.com", name: "Ana", issued: "2026-11-27" }), key);
  // A different keypair's public key rejects it.
  assert.throws(() => verifyWithApp(keypair().public, key));
});

test("only completed, paid sessions from the right link qualify", () => {
  assert.ok(sessionIsPaid(paidSession, "plink_123"));
  assert.ok(sessionIsPaid(paidSession, undefined));
  assert.ok(!sessionIsPaid(paidSession, "plink_other"));
  assert.ok(!sessionIsPaid({ ...paidSession, payment_status: "unpaid" }));
  assert.ok(!sessionIsPaid({ ...paidSession, status: "open" }));
  assert.ok(sessionIsPaid({ ...paidSession, payment_status: "no_payment_required" }));
  assert.equal(isoDate(paidSession.created), "2026-11-18");
});

test("the claim page shows a working key for a paid session", { skip: !existsSync(cli) && "license tool not built" }, async () => {
  const kp = keypair();
  const env = { LICENSE_SECRET_KEY: kp.secret, STRIPE_SECRET_KEY: "rk_test_x", PAYMENT_LINK_ID: "plink_123" };
  const realFetch = globalThis.fetch;
  let asked;
  globalThis.fetch = async (url, init) => {
    asked = { url, auth: init.headers.Authorization };
    return new Response(JSON.stringify(paidSession), { status: 200 });
  };
  try {
    const res = await worker.fetch(new Request("https://lic.example/claim?session_id=cs_test_a1B2c3"), env);
    assert.equal(res.status, 200);
    assert.equal(asked.url, "https://api.stripe.com/v1/checkout/sessions/cs_test_a1B2c3");
    assert.equal(asked.auth, "Bearer rk_test_x");
    const html = await res.text();
    assert.ok(html.includes("Ana &lt;b&gt;") || html.includes("buyer@example.com"));
    assert.ok(!html.includes("<b>\"") && !html.includes("Ana <b>"), "buyer name must be escaped");
    const key = html.match(/T2M1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/)[0];
    const payload = verifyWithApp(kp.public, key);
    assert.equal(payload.id, "cs_test_a1B2c3");
    assert.equal(payload.email, "buyer@example.com");
    assert.equal(payload.issued, "2026-11-18");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("bad or unpaid links get no key", async () => {
  const kp = keypair();
  const env = { LICENSE_SECRET_KEY: kp.secret, STRIPE_SECRET_KEY: "rk_test_x" };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ ...paidSession, payment_status: "unpaid" }), { status: 200 });
  try {
    const bad = await worker.fetch(new Request("https://lic.example/claim?session_id=../../etc"), env);
    assert.equal(bad.status, 400);
    const unpaid = await worker.fetch(new Request("https://lic.example/claim?session_id=cs_test_zz"), env);
    assert.equal(unpaid.status, 402);
    assert.ok(!(await unpaid.text()).includes("T2M1."));
    const post = await worker.fetch(new Request("https://lic.example/claim", { method: "POST" }), env);
    assert.equal(post.status, 405);
  } finally {
    globalThis.fetch = realFetch;
  }
});
