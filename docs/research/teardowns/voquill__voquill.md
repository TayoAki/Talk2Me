# voquill/voquill

## Snapshot
- Commit `2a38947` (2026-11-21).
- License: root `LICENCE` is AGPLv3 with a preamble carving out `enterprise/`, which is under the proprietary "Voquill Enterprise License" (`enterprise/LICENCE`: personal, educational or 30-day evaluation use only; commercial use needs a contract and a signed config key). Every `packages/*/LICENCE` copies the root AGPL file, yet `packages/rust_transcription/Cargo.toml` and `packages/typescript-config/package.json` declare MIT, and `packages/flutter_video_looper/LICENSE` is a "TODO" placeholder. Treat it all as AGPL.
- Parts: `apps/desktop` (Tauri 2 + React/MUI, AGPL); `mobile/` (Flutter, iOS keyboard extension, AGPL); `enterprise/gateway` and `enterprise/admin` (self-hosted Node gateway and admin UI, proprietary); `cli/` (Rust); `apps/docs`; shared `packages/`.
- The consumer backend is not here: `pnpm-workspace.yaml` lists `apps/firebase/functions`, which does not exist in the repo.
- Platforms in code: macOS, Windows, Linux X11 and Wayland (`apps/desktop/src-tauri/src/platform/`).
- Size: about 1,900 files, 185k lines.

## Pipeline
Paths under `apps/desktop/`. Rust key listener (`src-tauri/src/platform/keyboard.rs`) emits held keys → TypeScript `ActivationController` (`packages/desktop-utils/src/activation.ts`) → cpal recording (`src-tauri/src/platform/audio.rs`) → a transcription session (`src/sessions/`) → replacements and symbol conversion (`src/utils/string.utils.ts`) → LLM post-processing (`src/actions/transcribe.actions.ts`) → output routing (`src/utils/output-routing.utils.ts`) → Rust insertion (`src-tauri/src/platform/*/input.rs`). Orchestrated by `src/strategies/dictation.strategy.ts`.

## Hotkey capture
- A forked `rdev` runs in a separate child process and streams key events to the app over localhost TCP (`platform/keyboard.rs`).
- macOS and Windows use `rdev::grab` so hotkey keys are swallowed (`platform/macos/keyboard.rs`, `platform/windows/keyboard.rs`). Fn and modifier-only combos are handled.
- Hold vs toggle is one gesture: a press under 500 ms locks recording on, a longer hold is push-to-talk (`activation.ts`).
- Wayland: the listener is disabled (`platform/linux/keyboard.rs`). Compositor keybindings run a trigger script that POSTs to a local bridge server (`src-tauri/src/system/bridge_server.rs`, `docs/wayland-hotkeys-wlroots.md`).

## Audio capture and VAD
- cpal in Rust with device caching (`platform/audio.rs`); system volume is dimmed while recording.
- No client-side VAD found.

## Speech-to-text engines and model management
- Local: a `whisper-rs` sidecar with a localhost REST API, shipped as CPU and GPU binaries (Metal, Vulkan) (`packages/rust_transcription`). It downloads Whisper tiny to turbo from Hugging Face (`src/models.rs`, `downloads.rs`).
- Cloud with your own key: Groq, OpenAI, Deepgram, AssemblyAI, ElevenLabs, Azure, Gemini, Speaches and others (`packages/voice-ai/src`), plus Voquill's own cloud.
- Streaming sessions for Deepgram, AssemblyAI, ElevenLabs, Azure (`src/sessions/*-transcription-session.ts`). The local "session" only buffers chunks and transcribes at finalize (`streaming_sessions.rs`).

## Text insertion
- macOS: writes `AXSelectedText` on the focused element first, then falls back to clipboard + ⌘V (`platform/macos/accessibility.rs` `insert_text_at_cursor`, `platform/macos/input.rs`).
- Windows: clipboard + `SendInput`, console detection, Unicode typing fallback (`platform/windows/input.rs`).
- Linux: enigo/xdotool on X11; ydotool or wtype on Wayland (`platform/linux/x11/input.rs`, `wl/input.rs`).
- Per-app insertion method and paste keybind (migrations `032`, `068` in `src-tauri/src/db/migrations`); clipboard restore is optional.

## AI cleanup / formatting
- Providers: OpenAI, Claude, Gemini, Groq, Cerebras, DeepSeek, OpenRouter, xAI, Azure OpenAI, OpenAI-compatible, Ollama, Voquill cloud.
- Prompts live in "tones": `apps/desktop/src/utils/tone.utils.ts`, wrapped by `src/utils/prompt.utils.ts`. Default "Polished" tone:
  > Without changing word-choice, clean up the transcript.
  > Remove filler words, false starts, and repetitions. Keep the original meaning intact.
  > When the speaker corrects themselves, only keep the corrected version.
  > Do NOT use em-dash symbols (—) in your response.
  > Respond with JSON only: { "result": "<processed-transcript>" }

## Context awareness
- The focused app is registered as an "app target" and can be bound to a tone (`src/actions/app-target.actions.ts`, migrations `019`, `020`).
- Rust can read the focused field, selected text and an accessibility-tree text dump (`get_text_field_info`, `get_screen_context` in `platform/macos/accessibility.rs`). These feed the assistant tool (`src/tools/get-accessibility-info.tool.ts`); not found in the cleanup prompt.

## Dictionary, snippets, modes, command mode
- Glossary terms go into a Whisper prompt localized per language; replacement rules run after STT (`prompt.utils.ts`, `string.utils.ts`). A hotkey adds selected text to the dictionary (`src/components/root/AppSideEffects.tsx`).
- Snippets: not found beyond replacement rules.
- Tones: Polished, Verbatim, Email, Chat, Formal, custom.
- Assistant mode: an agent loop with tools to read context, paste and run terminal commands (`src/strategies/agent.strategy.ts`, `src/tools/`). No dedicated "rewrite selection" flow found.
- "Realtime output" pastes interim segments, Verbatim tone only (`dictation.strategy.ts`). Remote output to a paired device (`system/remote_sender.rs`).

## Product plumbing
- Onboarding with microphone and accessibility forms (`src/components/onboarding/`).
- Tauri updater from GitHub Releases (`tauri.prod.conf.json`); a workflow re-signs because Azure Trusted Signing invalidates the updater signature (`.github/workflows/resign-windows-updater.yml`).
- Firebase auth, Stripe (`packages/pricing`), a daily free word limit on cloud use, Mixpanel (`src/utils/analytics.utils.ts`); RevenueCat on mobile (`mobile/pubspec.yaml`).
- Enterprise gateway checks a signed license key (`enterprise/gateway/src/utils/license-key.utils.ts`).

## Quality signals
- About 100 test files, WebdriverIO integration tests, 14 workflows, TypeScript bindings generated with specta (`scripts/bindings.sh`).
- Debt: `commands.rs` is 3,200 lines; accessibility files exceed 2,000 lines; `console.log` left in prompt code; mobile README is the Flutter template.

## Worth borrowing
AGPL (and proprietary for `enterprise/`): a closed-source product may not copy code. Ideas only.
1. AX-insert first, clipboard second (`platform/macos/accessibility.rs`).
2. Key listener in a supervised child process (`ensure_listener_child` in `platform/keyboard.rs`).
3. Tap-to-lock versus hold in one controller (`activation.ts`).
4. Wayland bridge-server design (`docs/wayland-hotkeys-wlroots.md`).
5. Per-language glossary prompts to stop Whisper drifting to English (`prompt.utils.ts`).
6. Per-app paste keybind and insertion method.

## Gaps vs Wispr Flow
- No snippets, no selection-rewrite command, no VAD.
- Context is per-app tone only; no local partials.

## Scores
- Feature parity with Wispr Flow: 7. Strong core, styles, dictionary, history and mobile; snippets and command mode are missing.
- Code quality as a reference: 7. Clear platform split and typed bindings; several very large files.
- Maturity: 8. Signed, auto-updating, three desktop platforms and mobile.
- Reuse-friendliness for a closed-source paid product: 2. AGPL plus a proprietary enterprise directory.
