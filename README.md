# Talk2Me

Voice dictation that writes for the app you're in. Hold a shortcut, speak, and
clean text appears at your cursor, formatted as an email, a chat message, a
prompt or a terminal command depending on where you are. Speech recognition runs
on your computer, AI cleanup can too, and it's a one-time $10 purchase.

| Folder | What's in it |
| --- | --- |
| [`app/`](app/) | The desktop app (Tauri 2: Rust + React). Start with [`app/README.md`](app/README.md). |
| [`app/src-tauri/crates/talk2me-core/`](app/src-tauri/crates/talk2me-core/) | Talk2Me's dictation logic: app detection, styles, prompts, output guards, snippets, license checks. |
| [`web/`](web/) | Talk2Me Web: voice and meeting notes in a phone or computer browser, installable. Start with [`web/README.md`](web/README.md). |
| [`app/src-tauri/crates/talk2me-wasm/`](app/src-tauri/crates/talk2me-wasm/) | `talk2me-core`'s notes logic compiled to WebAssembly for Talk2Me Web. |
| [`app/src-tauri/crates/talk2me-license/`](app/src-tauri/crates/talk2me-license/) | The tool that creates the signing keypair and issues license keys. |
| [`docs/RELEASING.md`](docs/RELEASING.md) | Signing, license keys, updater keys and cutting a release. |

The app's source is public so you can read what it does with your voice and
text. It is not open source: no license is granted for Talk2Me's own code, and
the third-party code it builds on keeps its own licenses
([`app/THIRD_PARTY_NOTICES.md`](app/THIRD_PARTY_NOTICES.md)). Research,
competitor notes and quality test sets are kept in a private repository.

## What makes it different

The survey found plenty of free dictation apps, so Talk2Me competes on the parts
they lack:

- **Formats for the app you're in**: the frontmost app is classified (email, work
  chat, personal chat, AI chat, code, terminal, document) and each category has its
  own style, editable per category and per app.
- **AI cleanup that can't go rogue**: replies that answer a dictated question, add
  content, drop content or rewrite it are rejected, and the transcript is pasted
  instead. Prompts and guards are checked against real models with an eval harness.
- **Works offline out of the box**: Talk2Me Local AI bundles llama.cpp and downloads
  a small Apache-2.0 model on request; no API key needed.
- **Command mode and snippets**: edit selected text by voice; say a phrase to type
  saved text.
- **Voice notes and meeting notes without a bot**: records your microphone and your
  computer's sound (macOS 14.6+, Windows, Linux with PulseAudio or PipeWire), labels
  "You" and "Others", and writes a summary, decisions, action items and open
  questions, or formal board minutes for HOA, condo and nonprofit boards
  (attendance, quorum, motions with mover, seconder and vote), offline. Numbers in the notes that weren't said are flagged. Notes can be
  searched, tagged, rewritten (follow-up email, shorter, your own styles), sent to a
  webhook (Zapier, Make, n8n), read by AI assistants over MCP (`talk2me --mcp`) and
  synced both ways through a folder in iCloud Drive, Dropbox, Google Drive or OneDrive:
  read and edit notes on a phone or the web, and drop a phone's voice memo in the
  folder's Inbox to have it turned into a note.
- **Talk2Me Web and phone apps**: the same voice notes, meeting notes (share the
  meeting's tab in Chrome or Edge; no bot) and board minutes in any browser and as
  Android and iPhone apps, plus an Apple Watch app that records voice notes for the
  iPhone. Speech is transcribed on the device, and notes move both ways through the
  synced folder.
- **Lifetime license verified offline**: keys are signed with Ed25519 and checked
  in the app, so a license keeps working with no server to run.

## Licensing

Talk2Me is proprietary. It is built on [Handy](https://github.com/cjpais/Handy)
(MIT) and ships [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT); their
notices are in [`app/THIRD_PARTY_NOTICES.md`](app/THIRD_PARTY_NOTICES.md) and
[`app/LICENSES/`](app/LICENSES/).
