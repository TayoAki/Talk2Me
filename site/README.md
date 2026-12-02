# Marshmemos site and license server

The website (home, download, pricing, your license, privacy, terms), the
Stripe checkout for the one-time license, and the API the desktop app calls to
keep a license on one computer. One Node service with Postgres; its only
dependency is `pg`.

```
Buy for $10 ─► Stripe Checkout ─► /thanks?session_id=…  shows the key
                     │
                     └─ webhook ─► license stored (and emailed, if email is set up)

App: Activate ─► POST /api/activate {key, hashed device id, name, platform}
                     ├─ free, or this computer ─► signed activation, checked offline from then on
                     └─ another computer has it ─► 409, with its name
App, once a day ─► POST /api/validate ─► "moved" or "refunded" takes it off this computer
Your license page ─► see the computer, release it (3 moves per 30 days), email the key
```

Keys (`T2M1.…`) and activations (`T2A1.…`) are Ed25519-signed with the license
secret key; the app checks both with the public key compiled into release
builds (`app/src-tauri/crates/marshmemos-core/src/license.rs`). Keys issued by
hand with `marshmemos-license issue` activate the same way.

## Set up (once)

1. **License keypair.** On your own computer, keep the secret offline and
   backed up: losing it means no new key works in existing builds.

   ```bash
   cd app/src-tauri
   cargo run -p marshmemos-license -- keygen --out ~/marshmemos-license-secret.key
   ```

   Put the printed public key in the GitHub repository variable
   `MARSHMEMOS_LICENSE_PUBLIC_KEY`.

2. **Stripe.** Create a product "Marshmemos" with a one-time price ($10), and
   note its price id (`price_…`). Create a restricted key with write access
   to Checkout Sessions and read access to Prices.

3. **Deploy** this folder (Railway: root directory `site`, plus a Postgres
   database; `railway.json` sets the start command and health check). Set:

   | Variable                | What                                                           |
   | ----------------------- | -------------------------------------------------------------- |
   | `DATABASE_URL`          | Postgres connection string (Railway provides it)               |
   | `LICENSE_SECRET_KEY`    | the 64-hex secret from step 1                                  |
   | `STRIPE_SECRET_KEY`     | the restricted key from step 2                                 |
   | `STRIPE_PRICE_ID`       | the one-time price (`price_…`)                                 |
   | `STRIPE_WEBHOOK_SECRET` | from step 4 (`whsec_…`)                                        |
   | `PUBLIC_URL`            | the site's address, such as `https://marshmemos.app`           |
   | `SUPPORT_EMAIL`         | shown on the license, privacy and terms pages                  |
   | `RESEND_API_KEY`        | optional: email keys after purchase and on request             |
   | `EMAIL_FROM`            | optional: sender for those emails, on a domain Resend verified |
   | `STRIPE_AUTOMATIC_TAX`  | optional: `true` to have Stripe Tax add sales tax/VAT          |
   | `GITHUB_TOKEN`          | optional: raises GitHub's rate limit for the download links    |
   | `MAX_MOVES_PER_30_DAYS` | optional: default 3                                            |

4. **Stripe webhook.** Add an endpoint at `https://<site>/api/stripe/webhook`
   for `checkout.session.completed`, `checkout.session.async_payment_succeeded`
   and `charge.refunded`, and set its signing secret as `STRIPE_WEBHOOK_SECRET`.

5. **App builds.** Set the repository variable `MARSHMEMOS_SITE_URL` to the
   site's address. Release builds then activate licenses on one computer and
   point Buy at the site's pricing. Without it, a valid key alone unlocks any
   number of computers.

Download links go to the installers in the repository's latest published
GitHub release; until there is one, each says "Coming soon".

## Refunds and support

A refund in Stripe turns the license off: it can't activate again, and the
app takes it off its computer at its next daily check. To give a key by hand
(a giveaway or a sale outside Stripe), use `marshmemos-license issue`.

## Tests

```bash
(cd ../app/src-tauri && cargo build -p marshmemos-license)   # optional: app-side checks
npm install
npm test                                                     # in-memory store
TEST_DATABASE_URL=postgres://… npm test                      # Postgres (drops its tables first)
```

The `Site and license server` workflow runs both on every change.
