// The few Stripe calls the site makes, over its REST API (no SDK).

import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.stripe.com/v1";

/** Stripe's form encoding, with nested keys as `a[b][c]`. */
export function formEncode(value, prefix = "", out = new URLSearchParams()) {
  if (value === undefined || value === null) return out;
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      formEncode(v, prefix ? `${prefix}[${k}]` : k, out);
    }
  } else {
    out.append(prefix, String(value));
  }
  return out;
}

export function stripeClient(secretKey, fetchImpl = fetch) {
  const call = async (method, path, body) => {
    const response = await fetchImpl(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        "Stripe-Version": "2025-03-31.basil",
      },
      body: body ? formEncode(body).toString() : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data?.error?.message ?? `Stripe answered ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return data;
  };
  return {
    /** A hosted Checkout page for one copy of `price`, paid once. */
    createCheckout: ({ price, successUrl, cancelUrl, automaticTax }) =>
      call("POST", "/checkout/sessions", {
        mode: "payment",
        line_items: { 0: { price, quantity: 1 } },
        success_url: successUrl,
        cancel_url: cancelUrl,
        allow_promotion_codes: "true",
        customer_creation: "always",
        ...(automaticTax ? { automatic_tax: { enabled: "true" } } : {}),
        metadata: { product: "marshmemos" },
        payment_intent_data: { metadata: { product: "marshmemos" } },
      }),
    session: (id) => call("GET", `/checkout/sessions/${encodeURIComponent(id)}`),
    price: (id) => call("GET", `/prices/${encodeURIComponent(id)}`),
  };
}

/** Whether a Checkout Session is a paid Marshmemos purchase. */
export function sessionIsPaid(session) {
  if (!session || session.object !== "checkout.session") return false;
  if (session.status !== "complete") return false;
  if (!["paid", "no_payment_required"].includes(session.payment_status)) return false;
  return session.metadata?.product === "marshmemos";
}

/**
 * The event in a webhook request, after checking its `Stripe-Signature`
 * header against the endpoint's signing secret. Throws when it doesn't match
 * or is older than `toleranceSeconds`.
 */
export function verifyWebhook(rawBody, header, secret, now = Date.now(), toleranceSeconds = 300) {
  const parts = {};
  for (const p of String(header ?? "").split(",")) (parts[p.split("=")[0]] ??= []).push(p);
  const timestamp = Number(parts.t?.[0]?.split("=")[1]);
  const signatures = (parts.v1 ?? []).map((p) => p.slice(3));
  if (!timestamp || signatures.length === 0) throw new Error("No signature");
  if (Math.abs(now / 1000 - timestamp) > toleranceSeconds) throw new Error("Signature too old");
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  const ok = signatures.some((s) => {
    const given = Buffer.from(s, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!ok) throw new Error("Signature doesn't match");
  return JSON.parse(rawBody);
}

/** How a price reads on the page: "$10". */
export function priceLabel(price) {
  if (!price || typeof price.unit_amount !== "number") return null;
  const amount = price.unit_amount / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: (price.currency ?? "usd").toUpperCase(),
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
