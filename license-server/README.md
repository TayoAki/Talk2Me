# Marshmemos license claim page

A Cloudflare Worker (one file, no dependencies) that gives buyers their license
key right after they pay with a Stripe Payment Link. Nothing is stored: the key
is signed from the Checkout Session's own details, and Ed25519 signatures are
deterministic, so the same link always shows the same key.

```
Buyer pays on Stripe ─► redirected to /claim?session_id=cs_live_…
                         │
                         ├─ Worker asks Stripe: is this session complete and paid?
                         └─ yes ─► signs {id: session id, email, name, issued} ─► shows the key
```

The app verifies keys offline with the public key compiled into release builds
(`MARSHMEMOS_LICENSE_PUBLIC_KEY`), so the Worker is only needed at purchase time.
If it is down, buyers can still get keys from you by hand (see below).

## Setup (once)

1. **Create the license keypair** (keep the secret key offline and backed up; losing
   it means you can't issue keys that existing builds accept):

   ```bash
   cd app/src-tauri
   cargo run -p marshmemos-license -- keygen --out ~/marshmemos-license-secret.key
   ```

   Put the printed public key in the GitHub repository variable
   `MARSHMEMOS_LICENSE_PUBLIC_KEY` so release builds embed it.

2. **Stripe**: create a Product (Marshmemos, $10, one-time) and a Payment Link for it.
   Under *After payment*, choose "Don't show confirmation page" and redirect to
   `https://<your-worker>/claim?session_id={CHECKOUT_SESSION_ID}`.
   Create a restricted API key with **Checkout Sessions: Read** only.

3. **Deploy the Worker** (`npx wrangler login` first):

   ```bash
   cd license-server
   npx wrangler secret put LICENSE_SECRET_KEY   # paste the 64-hex secret key
   npx wrangler secret put STRIPE_SECRET_KEY    # paste the restricted key
   npx wrangler deploy
   ```

   Optionally set `PAYMENT_LINK_ID` (only that link's purchases get keys) and
   `DOWNLOAD_URL` in `wrangler.toml`.

4. Set the repository variable `MARSHMEMOS_BUY_URL` to the Payment Link URL so the app's
   Buy button opens it.

## Issuing a key by hand

For a support request, a giveaway or a purchase outside Stripe:

```bash
cd app/src-tauri
cargo run -p marshmemos-license -- issue --secret-file ~/marshmemos-license-secret.key \
  --id manual-0001 --email buyer@example.com --name "Buyer Name"
```

## Refunds and leaked keys

Add the license id (the Checkout Session id, or your manual id) to `REVOKED_IDS` in
`app/src-tauri/src/licensing.rs` and ship an update. Offline licenses can't be
revoked instantly; that is the trade-off for keys that work forever without a server.

## Other payment providers

Stripe isn't a merchant of record, so you handle sales tax/VAT yourself (Stripe Tax
can calculate it). To have a provider handle tax, use Polar or Paddle (Lemon Squeezy takes
no new sign-ups and shuts down on 31 March 2027):
call `issueKey()` from `src/index.js` in their order webhook or success redirect the
same way `claim()` does here.

## Tests

```bash
(cd ../app/src-tauri && cargo build -p marshmemos-license)
node --test test/claim.test.mjs
```

The tests sign keys with the Worker code and verify them with the app's own Rust
verifier, so the two can't drift apart.
