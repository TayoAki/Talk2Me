# Talk2Me

Voice dictation that writes for the app you're in. Hold a shortcut, speak, and
clean text appears at your cursor, formatted as an email, a chat message, a
prompt or a terminal command depending on where you are. Speech recognition runs
on your computer, AI cleanup can too, and it's a one-time $10 purchase.

| Folder | What's in it |
| --- | --- |
| [`app/`](app/) | The desktop app (Tauri 2: Rust + React). Start with [`app/README.md`](app/README.md). |
| [`app/src-tauri/crates/talk2me-core/`](app/src-tauri/crates/talk2me-core/) | Talk2Me's dictation logic: app detection, styles, prompts, output guards, snippets, license checks. |
| [`app/src-tauri/crates/talk2me-license/`](app/src-tauri/crates/talk2me-license/) | The tool that creates the signing keypair and issues license keys. |
| [`docs/RELEASING.md`](docs/RELEASING.md) | Signing, license keys, updater keys and cutting a release. |
| [`docs/research/`](docs/research/) | The survey of open-source Wispr Flow alternatives the app was planned from, and [who to sell it to first](docs/research/positioning.md). |
| [`references/`](references/) | Manifest and fetch script for the reference projects (clones are not committed). |

## What makes it different

The survey found plenty of free dictation apps, so Talk2Me competes on the parts
they lack (see [`docs/research/wispr-flow-alternatives.md`](docs/research/wispr-flow-alternatives.md)):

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
- **Lifetime license verified offline**: keys are signed with Ed25519 and checked
  in the app, so a license keeps working with no server to run.

## Licensing

Talk2Me is proprietary. It is built on [Handy](https://github.com/cjpais/Handy)
(MIT) and ships [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT); their
notices are in [`app/THIRD_PARTY_NOTICES.md`](app/THIRD_PARTY_NOTICES.md) and
[`app/LICENSES/`](app/LICENSES/).
