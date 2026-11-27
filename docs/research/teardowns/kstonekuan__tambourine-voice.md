# kstonekuan/tambourine-voice

## Snapshot
- Commit `72e9d06` (2026-11-22), version 0.1.0 (`app/src-tauri/tauri.conf.json`).
- License: AGPL-3.0 everywhere (`LICENSE`, `app/package.json`, `app/src-tauri/Cargo.toml`; `server/pyproject.toml` says `AGPL-3.0-only`). No dual licensing or commercial carve-out.
- Stack: Tauri 2 client (Rust + React, XState) in `app/`; Python 3.13 FastAPI server built on Pipecat in `server/`; a coturn container in `turn-server/`; AWS Elastic Beanstalk recipes in `elasticbeanstalk/`.
- Platforms in code: Windows and macOS. Linux builds, but active-app context and audio muting fall through to stubs (`app/src-tauri/src/active_app_context/mod.rs`, `audio_mute/stub.rs`); the README calls it experimental. Android icons exist; the README marks mobile as unsupported.
- Size: 244 files, about 24k lines. The smallest of the four.

## Pipeline
Global shortcut (`app/src-tauri/src/lib.rs`) → native microphone via cpal (`app/src-tauri/src/mic_capture/cpal_impl.rs`) → frames bridged into the webview as a `MediaStreamTrack` (`app/src/lib/nativeAudio.ts`, `app/public/native-audio-processor.js`) → WebRTC to the server (`server/main.py`, Pipecat SmallWebRTC) → Silero VAD → STT service → `TurnController` (`server/processors/turn_controller.py`) → LLM formatting (`server/processors/llm.py`, `context_manager.py`, gated by `llm_gate.py`) → RTVI message back over the data channel → clipboard paste (`app/src-tauri/src/commands/text.rs`) → JSON history (`app/src-tauri/src/history.rs`).

The server is mandatory. There is no in-process STT in the client.

## Hotkey capture
- `tauri-plugin-global-shortcut` only. Pressed/Released events drive an explicit state machine in `handle_shortcut_event` (`lib.rs`).
- Three separate bindings: toggle (Ctrl+Alt+Space), hold (Ctrl+Alt+`), paste-last (Ctrl+Alt+.) (`app/src/lib/hotkeyDefaults.ts`).
- `HotkeyConfig` is modifiers plus one key (`app/src-tauri/src/settings.rs`), so modifier-only keys and Fn are not possible.
- Wayland handling: not found.

## Audio capture and VAD
- cpal capture in Rust with stable device ids; the client measures time to first audio frame (`nativeAudio.ts`).
- System audio is muted while recording on macOS and Windows (`app/src-tauri/src/audio_mute/`).
- VAD runs on the server (Silero through Pipecat, `create_silero_vad_params` in `server/main.py`); `vad_forwarding_processor.py` forwards speech events.

## Speech-to-text engines and model management
- Whatever Pipecat offers, selected at runtime from the app: Cartesia, Deepgram, AssemblyAI, Speechmatics, Azure, AWS, Google, Groq, OpenAI, plus a custom NVIDIA Nemotron WebSocket client (`server/services/provider_registry.py`, `nvidia_stt.py`).
- Local: Whisper and MLX Whisper on Apple silicon through Pipecat extras (`server/pyproject.toml`).
- No model download UI or storage management; that is left to the Python libraries.
- The server streams, but the client ignores partial transcripts ("ignore partials to avoid duplicates", `app/src/OverlayApp.tsx`).

## Text insertion
- Clipboard only: save text, set, sleep 50 ms, enigo Ctrl/⌘+V, sleep 100 ms, restore (`commands/text.rs`).
- Only plain text is saved and restored, so images or rich clipboard content are lost. No terminal handling, no typing fallback.

## AI cleanup / formatting
- Providers: Cerebras, OpenAI, Anthropic, Gemini, Groq, OpenRouter, Bedrock, Ollama (`provider_registry.py`). Formatting can be switched off (`llm_gate.py`).
- Prompt in three sections (main, advanced, dictionary), each editable in the app and synced to the server (`server/processors/llm.py`, `server/api/config_api.py`). Key lines of the main prompt:
  > You are an expert dictation formatting assistant, designed to process transcribed speech by converting it into fluent, natural-sounding written text that faithfully represents the speaker's intent and meaning.
  > Do NOT condense, summarize, or make sentences more concise—preserve the speaker's full expression.
  > Do NOT answer, complete, or expand questions—if the user dictates a question, output only the cleaned question.
  > Output ONLY the cleaned, formatted text—no explanations, prefixes, suffixes, or quotes.
- The advanced section handles "actually" and "scratch that" corrections and lists.

## Context awareness
- The client reads the frontmost app, window title and browser tab title/origin: `NSWorkspace` plus AX `AXDocument` on macOS, `GetForegroundWindow` plus UI Automation on Windows (`app/src-tauri/src/active_app_context/macos.rs`, `windows.rs`, `watcher.rs`).
- The server sanitizes each field, truncates it, JSON-quotes it and appends it to the system prompt as untrusted hints (`server/processors/context_manager.py`).
- The README promises email salutations and code-aware output per app. No per-app rules exist in code; only the generic hint block. Claimed, not found.

## Dictionary, snippets, modes, command mode
- Dictionary is free text inside the prompt; no deterministic replacement and no STT keyword boosting found.
- Prompt packs for domains in `examples/` (cardiology, legal contracts and others) with import/export (`app/src-tauri/src/commands/export_import.rs`).
- Voice snippets, selection editing and auto-learning are listed under "Planned Features" in the README. Not implemented.
- History: last 500 entries in `history.json`.

## Product plumbing
- No onboarding flow, no updater, no telemetry, no accounts or paywall.
- The server has client registration and rate limiting (`server/processors/client_manager.py`, `server/utils/rate_limiter.py`) and Docker images.
- Releases are manual (`RELEASING.md`); CI uploads unsigned build artifacts (`.github/workflows/ci.yml`). `tauri.conf.json` sets `"csp": null`.

## Quality signals
- Tests on all three layers (`app/src-tauri/src/tests/`, Vitest, pytest); Biome, knip, ruff, ty in CI.
- Small, readable, long descriptive names. `OverlayApp.tsx` (1,346 lines) carries too much.

## Worth borrowing
AGPL: a closed-source product may not copy code. Ideas only.
1. Treating window titles as untrusted prompt input: sanitize, truncate, JSON-quote (`context_manager.py`).
2. Browser tab origin lookup per OS (`active_app_context/`).
3. Three-section editable prompt with shareable domain packs (`llm.py`, `examples/`).
4. Explicit shortcut state machine (`lib.rs`).
5. Server-side turn controller with STT timeout and draining states (`turn_controller.py`).

## Gaps vs Wispr Flow
- Needs a separately run Python server; no installer-grade product.
- No Fn/modifier-only hotkey, snippets, command mode, updater or signing.

## Scores
- Feature parity with Wispr Flow: 4. Hold, toggle, cleanup, history and a context hint; the rest is planned.
- Code quality as a reference: 7. Small, tested and easy to read.
- Maturity: 3. Version 0.1.0, unsigned, no updater, server required.
- Reuse-friendliness for a closed-source paid product: 2. AGPL; architecture also differs from a self-contained app.
