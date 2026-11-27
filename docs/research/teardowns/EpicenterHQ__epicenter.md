# EpicenterHQ/epicenter

## Snapshot
- Paths: `W/` means `apps/whispering/`; everything else is from the repo root.
- Commit `fbd0255` (2026-11-26). The dictation app is `apps/whispering`, version 7.11.1.
- License: AGPL-3.0-or-later for every app and package (`LICENSE`, `W/package.json`, `W/src-tauri/Cargo.toml`). The root `LICENSE` says an MIT tier existed until 2026-08 and was dissolved; only already-published npm versions of four packages stay MIT. No commercial license is offered (`FINANCIAL_SUSTAINABILITY.md`).
- Stack: Tauri 2, SvelteKit (static build), Rust plugins; about 29k lines of Rust, TypeScript and Svelte under `W/`.
- Platforms: one build serves a browser and a Tauri window. The README says "Windows and Linux are untested"; the microphone-permission code is macOS-only (`W/packages/tauri-plugin-epicenter-recorder/src/permission.rs`).
- **Main finding: at this commit Whispering is a voice-notes app, not a dictation tool.** `W/README.md` ("What is not supported") lists push-to-talk, voice-activated recording, delivering text to the cursor, transformations/post-processing and import from Whispering 7. The code agrees: no `enigo`, `rdev`, keystroke or paste-injection code exists in `W/` or `packages/`; the only clipboard call is `navigator.clipboard.writeText` for the Copy buttons (`W/src/routes/components/actions.ts`). The earlier dictation product is said to survive at the tag `whispering-transformations`, which this shallow clone does not contain.

## Pipeline
Global shortcut (`W/src-tauri/src/shortcut.rs`) emits `whispering://toggle-recording` → the page starts or stops the recorder (`W/packages/recorder/src/tauri.ts`) → Rust writes Opus in WebM to `recordings/<id>.webm` (`W/packages/tauri-plugin-epicenter-recorder/src/recorder.rs`) → the user presses Transcribe → an OpenAI-compatible `audio/transcriptions` request (`packages/ai/src/client.ts`) goes to a saved endpoint or to the in-app engine (`W/packages/transcription/`) → the transcript is saved as a Markdown note (`W/src/lib/format/layout.ts`). There is no post-processing and no insertion; text leaves through Copy buttons.

## Hotkey capture
- `tauri-plugin-global-shortcut`, one chord, default `CommandOrControl+Shift+;`.
- Toggle only: the handler acts on `ShortcutState::Pressed` and ignores release (`W/src-tauri/src/shortcut.rs`).
- Modifier-only and Fn bindings are rejected by design. The README's Decisions section says: "Refused: a raw keyboard listener (`rdev`, a macOS `CGEventTap`); Fn or a modifier alone as a binding."
- No Wayland handling.

## Audio capture and VAD
- Desktop: cpal → rubato resample to 16 kHz → libopus → a hand-written WebM muxer that flushes every second, so a crash keeps the take (`recorder.rs`, `rate.rs`, `opus.rs`, `webm.rs` in the recorder plugin).
- Browser: MediaRecorder, kept in memory until Stop (`W/packages/recorder/src/browser.ts`).
- VAD: a `@ricky0123/vad-web` wrapper exists (`W/packages/recorder/src/vad-recorder.ts`), but nothing under `W/src` imports it. It is dead code at this commit.

## Speech-to-text engines and model management
- Cloud: any OpenAI-compatible endpoint the user saves, plus Ollama and LM Studio when detected locally (`packages/ai/src/custom-endpoints.ts`, `local-servers.ts`). Keys go in the Keychain (`W/src-tauri/src/secrets.rs`).
- Local: `transcribe-cpp` 0.1.0, the same engine family Handy uses, with Metal on macOS and Vulkan on Windows x64 and Linux (`W/packages/transcription/Cargo.toml`).
- Catalog of three models: Whisper Tiny, Whisper Small, Parakeet TDT 0.6B v3, each pinned to a Hugging Face commit and SHA-256 (`W/packages/transcription/src/transcription/catalog.rs`).
- Files are stored in the shared Hugging Face cache through `hf-hub`. Rust owns the idle-unload timer (`transcription/model_cache.rs`).
- Batch only, and manual: nothing is transcribed until the user presses the button.

## Text insertion
Not implemented. The README states: "Copy buttons are the only way text leaves the app."

## AI cleanup / formatting
Not implemented at this commit. The README says transformations "wait for a later release". `packages/ai/src` only calls `audio/transcriptions` and `models`; there is no chat-completion call and no prompt to quote.

## Context awareness
None.

## Dictionary, snippets, modes, command mode
None found.

## Product plumbing
- No onboarding flow; microphone access is requested on first use.
- No updater: neither `W/src-tauri/tauri.conf.json` nor `W/src-tauri/Cargo.toml` includes the updater plugin.
- No telemetry, account, license key or paywall. The README says "Whispering is free and has no sign-in". The hosted API at `api.epicenter.so` is described as retired (`FINANCIAL_SUSTAINABILITY.md`).
- Releases: no desktop build or signing workflow. `.github/workflows/` holds only format/autofix CI and landing-site deploys. `build:desktop` produces "a local, unsigned macOS app bundle" (`W/README.md`).

## Quality signals
- 26 TypeScript test files and 161 Rust `#[test]`s under `W/`, plus 18 test files in root `packages/`.
- Clear capability pattern with one composition file (`W/src/lib/app.ts`), and written rationale for each design rule (`W/README.md` Decisions, `W/ARCHITECTURE.md`).
- Risk: the product is mid-rewrite. `W/docs/recording-overlay.md` is marked historical, the VAD package is unused, and the feature set shrank sharply from the Whispering most people know.

## Worth borrowing
AGPL-3.0-or-later: a closed-source commercial product cannot copy this code. Ideas only.
1. Crash-safe recording by encoding to the final file from the first second: `W/packages/tauri-plugin-epicenter-recorder/src/webm.rs`, `opus.rs`.
2. Model pinning by commit and content hash in the shared Hugging Face cache: `W/packages/transcription/src/transcription/catalog.rs`.
3. Treating every model source as one OpenAI-compatible endpoint, including local-server discovery: `packages/ai/src/open-ai.ts`, `local-servers.ts`.
4. API-key rules (key bound to its base URL, no redirects, Keychain storage): `W/src-tauri/src/secrets.rs` and README "Models and keys".
5. macOS Metal shutdown workaround (`_exit` after cleanup): `W/packages/transcription/src/process.rs`.

## Gaps vs Wispr Flow
Almost everything: no hold-to-talk, no insertion at the cursor, no AI cleanup, no context awareness, no dictionary, no snippets, no command mode, no streaming, no signed releases or updates, macOS only in practice.

## Scores
- Feature parity with Wispr Flow: 2 — records and transcribes on a toggle shortcut, then stops; the dictation features were removed.
- Code quality as a reference: 7 — small, tested and well reasoned, but an unusual architecture in the middle of a rewrite.
- Maturity: 3 — no release pipeline, no updater, unsigned, one tested platform.
- Reuse-friendliness for a closed-source paid product: 2 — AGPL, and little dictation-specific code left to learn from.
