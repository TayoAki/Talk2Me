// Starts the Marshmemos site. Configuration comes from the environment; see
// README.md for each variable.
import { createServer } from "node:http";
import { createApp } from "./src/app.js";
import { resendEmail } from "./src/email.js";
import { signingKey } from "./src/license.js";
import { releases } from "./src/releases.js";
import { memoryStore, postgresStore } from "./src/store.js";
import { stripeClient } from "./src/stripe.js";

const env = process.env;
const store = env.DATABASE_URL ? await postgresStore(env.DATABASE_URL) : memoryStore();
await store.init();

let key = null;
try {
  key = env.LICENSE_SECRET_KEY ? signingKey(env.LICENSE_SECRET_KEY) : null;
} catch (e) {
  console.error(e.message);
}
if (!key) console.warn("LICENSE_SECRET_KEY is not set: checkout and activation are off.");
if (!env.DATABASE_URL) console.warn("DATABASE_URL is not set: licenses are kept in memory only.");

const handle = createApp({
  store,
  stripe: env.STRIPE_SECRET_KEY ? stripeClient(env.STRIPE_SECRET_KEY) : null,
  signingKey: key,
  releases: releases(env.GITHUB_REPO ?? "TayoAki/Talk2Me", { token: env.GITHUB_TOKEN }),
  email: env.RESEND_API_KEY
    ? resendEmail({
        apiKey: env.RESEND_API_KEY,
        from: env.EMAIL_FROM ?? "Marshmemos <license@marshmemos.app>",
      })
    : null,
  config: {
    priceId: env.STRIPE_PRICE_ID,
    webhookSecret: env.STRIPE_WEBHOOK_SECRET,
    automaticTax: env.STRIPE_AUTOMATIC_TAX === "true",
    publicUrl:
      env.PUBLIC_URL ?? (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : ""),
    supportEmail: env.SUPPORT_EMAIL ?? "",
    priceLabel: env.PRICE_LABEL,
    maxMoves: env.MAX_MOVES_PER_30_DAYS ? Number(env.MAX_MOVES_PER_30_DAYS) : undefined,
  },
});

const port = Number(env.PORT ?? 8080);
createServer(handle).listen(port, () => console.log(`Marshmemos site on :${port}`));
