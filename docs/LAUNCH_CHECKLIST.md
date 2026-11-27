# Launch checklist

What stands between this repository and selling Talk2Me for $10. Items marked
**you** need an account, a payment or a decision; the rest is done or scripted.
Step-by-step instructions for signing and releases are in [RELEASING.md](RELEASING.md).

## Decide first

- [ ] **you**: **Make the repository private** (or accept that the source is public).
      `TayoAki/Talk2Me` is public, so anyone can build the app from source and
      remove the license check. VoiceInk sells this way under GPL; for a closed
      $10 product a private repo is the usual choice. The fetch script, research
      and app all work the same in a private repo.
- [ ] **you**: Pick a name you can own. Check the trademark and domain for "Talk2Me"
      (it's a common phrase) before printing it on a store page.
- [ ] **you**: Merchant of record or not. Stripe Payment Links (supported by
      `license-server/`) make you responsible for sales tax/VAT; Polar or Paddle
      handle it for a few percent more. Not Lemon Squeezy: it takes no new sign-ups
      and shuts down on 31 March 2027. See `license-server/README.md`.
- [ ] **you**: What the free tier keeps. Currently: after the 14-day trial,
      dictation, history, dictionary and replacements stay free; AI cleanup,
      app styles, snippets and command mode need the license
      (`app/src-tauri/src/licensing.rs`, `TRIAL_DAYS`).

## Accounts and keys

- [ ] **you**: Generate the license keypair (`talk2me-license keygen`) and store the
      secret key offline in two places. Set `TALK2ME_LICENSE_PUBLIC_KEY`.
- [ ] **you**: Generate updater keys (`bunx tauri signer generate`) and set the updater
      secret and variable.
- [ ] **you**: Apple Developer Program ($99/year) for a Developer ID certificate and
      notarization. Unsigned Mac apps are blocked by Gatekeeper.
- [ ] **you**: Windows code signing (Azure Trusted Signing or an OV/EV certificate).
      Unsigned installers trigger SmartScreen warnings.
- [ ] **you**: Stripe product ($10, one-time) and Payment Link redirecting to the claim
      Worker; deploy the Worker (`license-server/README.md`); set `TALK2ME_BUY_URL`.

## Before the first release

- [ ] Run the release workflow and install each artifact on a real machine:
      macOS (Apple silicon and Intel), Windows 11 (x64, and ARM if you ship it),
      and one Linux desktop (X11 and Wayland). This repository's CI builds and unit
      tests them, but nothing here has run on a real Mac or Windows PC yet.
- [ ] On each OS, check by hand: microphone and accessibility permissions in
      onboarding; hold-to-talk and toggle; paste into a browser, an editor, a terminal
      and a chat app; command mode on selected text (it sends Cmd/Ctrl+C);
      app detection with **Settings → Styles → Test app detection**; Local AI
      download, first use and the 10-minute idle unload; trial, activation with a
      real key, and removal.
- [ ] Re-run the cleanup eval with both Local AI models on an Apple-silicon Mac and
      check latency (`app/AGENTS.md`); expected well under a second warm with Metal.
- [ ] Write a privacy policy (what leaves the device: nothing by default; with a
      cloud AI provider, the transcript and, unless turned off, the window title)
      and an end-user license agreement. Link both from the store page and the app.
- [ ] Support address and a refund policy; revoke refunded keys by listing their ids
      in `REVOKED_IDS` in the next update.
- [ ] Translations: new Talk2Me screens are English-only and fall back to English in
      the other 28 languages. Translate them or ship English-only at first.

## Known limitations to state honestly

- GNOME and KDE on Wayland don't report the focused app, so app styles fall back
  to "General" there (X11, Hyprland, Sway, macOS and Windows work).
- Local AI runs on the CPU on Intel Macs and on Windows/Linux without a Vulkan build;
  short dictations take a few seconds there. Apple silicon uses Metal.
- Offline license keys can't be revoked until the next update.
