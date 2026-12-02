// The Marshmemos site: the pages, the Stripe checkout and webhook, and the
// license API the desktop app calls to activate on one device.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isoDate,
  issueActivation,
  issueKey,
  normalizeKey,
  publicKeyHex,
  readKey,
} from "./license.js";
import { priceLabel, sessionIsPaid, verifyWebhook } from "./stripe.js";

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");
const DAY_MS = 86_400_000;
const MOVE_WINDOW_DAYS = 30;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};
const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "content-security-policy":
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; " +
    "connect-src 'self'; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'; base-uri 'none'",
};

export const escapeHtml = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

/** "ana@example.com" → "a••@example.com", for pages anyone with the key can open. */
export const maskEmail = (email) => {
  const [user, domain] = String(email ?? "").split("@");
  if (!domain) return "";
  return `${user.slice(0, 1)}${"•".repeat(Math.max(1, Math.min(user.length - 1, 6)))}@${domain}`;
};

/**
 * @param {object} deps
 * @param {ReturnType<import("./store.js").memoryStore>} deps.store
 * @param {ReturnType<import("./stripe.js").stripeClient> | null} deps.stripe
 * @param {import("node:crypto").KeyObject | null} deps.signingKey
 * @param {ReturnType<import("./releases.js").releases>} deps.releases
 */
export function createApp({
  store,
  stripe,
  signingKey,
  releases,
  config = {},
  email = null,
  now = () => Date.now(),
}) {
  const settings = {
    priceId: config.priceId ?? "",
    webhookSecret: config.webhookSecret ?? "",
    automaticTax: config.automaticTax ?? false,
    publicUrl: config.publicUrl ?? "",
    supportEmail: config.supportEmail ?? "",
    priceFallback: config.priceLabel ?? "$10",
    maxMoves: config.maxMoves ?? 3,
  };
  let price = { label: settings.priceFallback, at: 0 };

  const currentPrice = async () => {
    if (!stripe || !settings.priceId || now() - price.at < 3_600_000) return price.label;
    try {
      price = {
        label: priceLabel(await stripe.price(settings.priceId)) ?? settings.priceFallback,
        at: now(),
      };
    } catch {
      price = { label: settings.priceFallback, at: now() };
    }
    return price.label;
  };

  const baseUrl = (req) => {
    if (settings.publicUrl) return settings.publicUrl.replace(/\/$/, "");
    const proto = req.headers["x-forwarded-proto"] ?? "http";
    return `${proto}://${req.headers.host}`;
  };

  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
    res.end(body);
  };
  const json = (res, status, value) =>
    send(res, status, JSON.stringify(value), {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    });

  const fill = async (html, extra = {}) => {
    const values = {
      price: await currentPrice(),
      support_email: settings.supportEmail,
      year: String(new Date(now()).getFullYear()),
      ...extra,
    };
    return html
      .replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => values[k] ?? "")
      .replace(/\{\{(\w+)\}\}/g, (_, k) => escapeHtml(values[k] ?? ""));
  };

  const page = async (res, file, extra = {}, status = 200) => {
    const html = await readFile(path.join(PUBLIC_DIR, file), "utf8");
    send(res, status, await fill(html, extra), {
      "content-type": TYPES[".html"],
      "cache-control": "no-store",
    });
  };

  const message = (res, status, title, body) => page(res, "message.html", { title, body }, status);

  /** The license for a paid session: stored once, the same key every time. */
  const licenseFor = async (session) => {
    const existing = await store.license(session.id);
    if (existing) return existing;
    const details = session.customer_details ?? {};
    const issued = isoDate((session.created ?? now() / 1000) * 1000);
    const emailAddress = details.email ?? session.customer_email ?? "";
    const name = details.name ?? "";
    const created = await store.createLicense({
      id: session.id,
      email: emailAddress,
      name,
      issued,
      key: issueKey(signingKey, { id: session.id, email: emailAddress, name, issued }),
      payment_intent:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent?.id ?? null),
    });
    if (email && emailAddress) {
      email
        .sendKey({ to: emailAddress, key: created.key, manageUrl: `${settings.publicUrl}/manage` })
        .catch(() => undefined);
    }
    return created;
  };

  /** The stored license for a key, adding keys issued by hand on first use. */
  const licenseForKey = async (key) => {
    const payload = signingKey ? readKey(signingKey, key) : null;
    if (!payload) return null;
    return (
      (await store.license(payload.id)) ??
      (await store.createLicense({
        id: payload.id,
        email: payload.email ?? "",
        name: payload.name ?? "",
        issued: payload.issued ?? isoDate(now()),
        key: normalizeKey(key),
      }))
    );
  };

  const movesLeft = async (licenseId) =>
    Math.max(
      0,
      settings.maxMoves -
        (await store.releasesSince(licenseId, new Date(now() - MOVE_WINDOW_DAYS * DAY_MS))),
    );

  const readBody = (req, limit = 65_536) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > limit) {
          reject(Object.assign(new Error("Too large"), { status: 413 }));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
  const readJson = async (req) => {
    try {
      return JSON.parse((await readBody(req)) || "{}");
    } catch {
      return {};
    }
  };
  const readForm = async (req) => Object.fromEntries(new URLSearchParams(await readBody(req)));

  const ready = () => Boolean(signingKey);
  const DEVICE = /^[a-f0-9]{32,64}$/;

  const routes = {
    "GET /healthz": (req, res) => json(res, 200, { ok: true }),

    "GET /api/public-key": (req, res) =>
      signingKey
        ? json(res, 200, { public_key: publicKeyHex(signingKey) })
        : json(res, 503, { error: "not_ready" }),

    "GET /api/downloads": async (req, res) => json(res, 200, await releases.summary()),

    "POST /buy": async (req, res) => {
      if (!stripe || !settings.priceId || !ready()) {
        return message(
          res,
          503,
          "Checkout isn't open yet",
          "Buying Marshmemos isn't switched on yet. Please check back soon.",
        );
      }
      const base = baseUrl(req);
      try {
        const session = await stripe.createCheckout({
          price: settings.priceId,
          successUrl: `${base}/thanks?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${base}/#pricing`,
          automaticTax: settings.automaticTax,
        });
        send(res, 303, "", { location: session.url });
      } catch {
        message(
          res,
          502,
          "Checkout didn't open",
          "Stripe didn't answer. Please try again in a minute.",
        );
      }
    },

    "GET /thanks": async (req, res, url) => {
      const sessionId = url.searchParams.get("session_id") ?? "";
      if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId) || !stripe || !ready()) {
        return message(
          res,
          400,
          "This link isn't valid",
          "Open the link from your purchase, or find your key on the Manage page.",
        );
      }
      let license = await store.license(sessionId);
      if (!license) {
        let session;
        try {
          session = await stripe.session(sessionId);
        } catch {
          return message(
            res,
            502,
            "Try again in a minute",
            "We couldn't reach Stripe to check your purchase. Reload this page in a minute.",
          );
        }
        if (!sessionIsPaid(session)) {
          return message(
            res,
            402,
            "Payment not finished",
            "We can't find a finished payment for this link. If you just paid, reload this page in a minute.",
          );
        }
        license = await licenseFor(session);
      }
      if (license.status === "refunded") {
        return message(res, 410, "This purchase was refunded", "Its license no longer activates.");
      }
      return page(res, "thanks.html", { key: license.key, email: license.email });
    },

    "POST /api/stripe/webhook": async (req, res) => {
      const raw = await readBody(req, 1_048_576);
      let event;
      try {
        event = verifyWebhook(raw, req.headers["stripe-signature"], settings.webhookSecret, now());
      } catch {
        return json(res, 400, { error: "bad_signature" });
      }
      const object = event.data?.object;
      if (
        (event.type === "checkout.session.completed" ||
          event.type === "checkout.session.async_payment_succeeded") &&
        ready() &&
        sessionIsPaid(object)
      ) {
        await licenseFor(object);
      } else if (event.type === "charge.refunded" && object?.refunded && object.payment_intent) {
        await store.refundByPaymentIntent(
          typeof object.payment_intent === "string"
            ? object.payment_intent
            : object.payment_intent.id,
        );
      }
      return json(res, 200, { received: true });
    },

    // The desktop app: take this license's one device slot.
    "POST /api/activate": async (req, res) => {
      const body = await readJson(req);
      const license = await licenseForKey(body.key);
      if (!license) return json(res, 400, { error: "invalid_key" });
      if (license.status === "refunded") return json(res, 403, { error: "refunded" });
      const device = String(body.device ?? "");
      if (!DEVICE.test(device)) return json(res, 400, { error: "invalid_device" });
      const claim = await store.claim({
        license_id: license.id,
        device,
        device_name: String(body.device_name ?? "").slice(0, 80),
        platform: String(body.platform ?? "").slice(0, 20),
        at: new Date(now()),
      });
      if (!claim.ok) {
        return json(res, 409, {
          error: "other_device",
          device_name: claim.current?.device_name ?? "",
          platform: claim.current?.platform ?? "",
          activated_at: claim.current?.activated_at ?? null,
          manage_url: `${baseUrl(req)}/manage`,
        });
      }
      return json(res, 200, {
        activation: issueActivation(signingKey, {
          license: license.id,
          device,
          issued: isoDate(now()),
        }),
        license: { id: license.id, email: license.email, name: license.name },
      });
    },

    // The desktop app, now and then: is this device still the active one?
    "POST /api/validate": async (req, res) => {
      const body = await readJson(req);
      const license = await licenseForKey(body.key);
      if (!license) return json(res, 400, { error: "invalid_key" });
      if (license.status === "refunded")
        return json(res, 200, { active: false, reason: "refunded" });
      const activation = await store.activation(license.id);
      if (!activation || activation.device !== String(body.device ?? "")) {
        return json(res, 200, { active: false, reason: "released" });
      }
      await store.touch(license.id, new Date(now()));
      return json(res, 200, { active: true });
    },

    // The desktop app, when its license is removed: free the slot.
    "POST /api/deactivate": async (req, res) => {
      const body = await readJson(req);
      const license = await licenseForKey(body.key);
      if (!license) return json(res, 400, { error: "invalid_key" });
      const activation = await store.activation(license.id);
      if (activation && activation.device === String(body.device ?? "")) {
        await store.release(license.id, new Date(now()));
      }
      return json(res, 200, { released: true });
    },

    // The Manage page: the license's device, and moving it.
    "POST /api/manage": async (req, res) => {
      const body = await readJson(req);
      const license = await licenseForKey(body.key);
      if (!license) return json(res, 400, { error: "invalid_key" });
      const activation = await store.activation(license.id);
      return json(res, 200, {
        email: maskEmail(license.email),
        issued: license.issued,
        status: license.status,
        moves_left: await movesLeft(license.id),
        activation: activation && {
          device_name: activation.device_name,
          platform: activation.platform,
          activated_at: activation.activated_at,
          last_seen: activation.last_seen,
        },
      });
    },

    "POST /api/release": async (req, res) => {
      const body = await readJson(req);
      const license = await licenseForKey(body.key);
      if (!license) return json(res, 400, { error: "invalid_key" });
      if (!(await store.activation(license.id))) return json(res, 200, { released: false });
      if ((await movesLeft(license.id)) === 0) return json(res, 429, { error: "too_many_moves" });
      await store.release(license.id, new Date(now()));
      return json(res, 200, { released: true, moves_left: await movesLeft(license.id) });
    },

    "POST /api/recover": async (req, res) => {
      const body = await readJson(req);
      const address = String(body.email ?? "").trim();
      if (email && /^[^@\s]+@[^@\s]+$/.test(address)) {
        const found = (await store.licensesByEmail(address)).filter((l) => l.status === "active");
        if (found.length) {
          email
            .sendKeys({
              to: address,
              keys: found.map((l) => l.key),
              manageUrl: `${baseUrl(req)}/manage`,
            })
            .catch(() => undefined);
        }
      }
      // The same answer either way, so the form doesn't say who bought.
      return json(res, 200, { sent: Boolean(email) });
    },
  };

  const PAGES = {
    "/": "index.html",
    "/download": "download.html",
    "/manage": "manage.html",
    "/privacy": "privacy.html",
    "/terms": "terms.html",
  };

  const staticFile = async (res, pathname) => {
    const file = path.normalize(path.join(PUBLIC_DIR, pathname));
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return false;
    const type = TYPES[path.extname(file)];
    if (!type || type.startsWith("text/html")) return false;
    try {
      const body = await readFile(file);
      send(res, 200, body, { "content-type": type, "cache-control": "public, max-age=3600" });
      return true;
    } catch {
      return false;
    }
  };

  return async function handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    try {
      const route = routes[`${req.method} ${url.pathname}`];
      if (route) return await route(req, res, url);
      if (req.method === "GET" && url.pathname.startsWith("/download/")) {
        const target = await releases.url(url.pathname.slice("/download/".length));
        return send(res, 302, "", {
          location: target ?? `/download?soon=${encodeURIComponent(url.pathname.slice(10))}`,
          "cache-control": "no-store",
        });
      }
      if (req.method === "GET" && PAGES[url.pathname]) return await page(res, PAGES[url.pathname]);
      if (req.method === "GET" && (await staticFile(res, url.pathname))) return;
      return message(res, 404, "Page not found", "That page isn't here.");
    } catch (e) {
      if (!res.headersSent) json(res, e.status ?? 500, { error: "server_error" });
    }
  };
}
