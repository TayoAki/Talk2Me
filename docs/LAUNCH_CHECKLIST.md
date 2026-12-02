# Launch checklist

What stands between this repository and selling Marshmemos for $10. Items marked
**you** need an account, a payment or a decision; the rest is done or scripted.
Step-by-step instructions for signing and releases are in [RELEASING.md](RELEASING.md).

## Decide first

- [x] **you**: Public or private source. Decided 28 Nov 2026: the app stays
      public; research, competitor notes and test sets moved to a private
      repository. Anyone can build the app from source and remove the license
      check; VoiceInk sells this way too. Add a license file that states the
      terms (all rights reserved, or a source-available license) so "public"
      isn't read as "open source".
- [ ] **you**: Pick a name you can own. Check the trademark and domain for "Marshmemos"
      (it's a common phrase) before printing it on a store page.
- [ ] **you**: Merchant of record or not. Stripe Checkout (the site in `site/`)
      makes you responsible for sales tax/VAT (Stripe Tax can add it); Polar or Paddle
      handle it for a few percent more. Not Lemon Squeezy: it takes no new sign-ups
      and shuts down on 31 March 2027. See `site/README.md`.
- [ ] **you**: What the free tier keeps. Currently: after the 14-day trial,
      dictation, history, dictionary and replacements stay free; AI cleanup,
      app styles, snippets and command mode need the license
      (`app/src-tauri/src/licensing.rs`, `TRIAL_DAYS`).

## Accounts and keys

- [ ] **you**: Generate the license keypair (`marshmemos-license keygen`) and store the
      secret key offline in two places. Set `MARSHMEMOS_LICENSE_PUBLIC_KEY`.
- [ ] **you**: Generate updater keys (`bunx tauri signer generate`) and set the updater
      secret and variable.
- [ ] **you**: Apple Developer Program ($99/year) for a Developer ID certificate and
      notarization. Unsigned Mac apps are blocked by Gatekeeper.
- [ ] **you**: Windows code signing (Azure Trusted Signing or an OV/EV certificate).
      Unsigned installers trigger SmartScreen warnings.
- [ ] **you**: Stripe product ($10, one-time price), restricted key and webhook;
      deploy the site and license server (`site/README.md`); set the repository
      variable `MARSHMEMOS_SITE_URL` so releases keep each license on one computer.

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
- [ ] Meeting notes on a real Mac (macOS 14.6 or later, including the System Audio
      Recording prompt) and a Windows PC: follow
      [`app/docs/testing-meeting-notes.md`](../app/docs/testing-meeting-notes.md).
      CI records the computer's audio on Linux and macOS 15 (process tap); on the
      Windows runner loopback returns silence to every client, so a real Windows PC
      is the only check of Windows loopback.
- [ ] Re-run the cleanup eval with both Local AI models on an Apple-silicon Mac and
      check latency (`app/AGENTS.md`); expected well under a second warm with Metal.
- [ ] Write a privacy policy (what leaves the device: nothing by default; with a
      cloud AI provider, the transcript and, unless turned off, the window title)
      and an end-user license agreement. Link both from the store page and the app.
- [ ] Support address and a refund policy; revoke refunded keys by listing their ids
      in `REVOKED_IDS` in the next update.
- [ ] Translations: new Marshmemos screens are English-only and fall back to English in
      the other 28 languages. Translate them or ship English-only at first.

## Known limitations to state honestly

- GNOME and KDE on Wayland don't report the focused app, so app styles fall back
  to "General" there (X11, Hyprland, Sway, macOS and Windows work).
- Local AI runs on the CPU on Intel Macs and on Windows/Linux without a Vulkan build;
  short dictations take a few seconds there. Apple silicon uses Metal.
- Offline license keys can't be revoked until the next update.
- Meeting notes tell "You" from "Others" only: everyone on the call is "Others".
  The computer's sound can't be recorded on macOS older than 14.6 (the microphone
  still is). Meeting notes need the Polished Local AI model (or a cloud model) to
  be reliable.
- No phone, web or watch app. Notes sync both ways through a folder in iCloud Drive,
  Dropbox, Google Drive or OneDrive, and phone voice memos dropped in its Inbox become
  notes, but only while the computer with Marshmemos is on.
