# AGENTS.md

Guidance for AI coding assistants (and people) working on the Marshmemos desktop app.

Marshmemos is a paid, proprietary voice dictation app forked from the MIT-licensed
[Handy](https://github.com/cjpais/Handy) (see `THIRD_PARTY_NOTICES.md`). Most of the
platform code below is Handy's; Marshmemos' own logic lives in
`src-tauri/crates/marshmemos-core/` and the `smart.rs`, `licensing.rs` and `local_ai.rs`
modules. Its source is public on GitHub, but it is not open source. Research,
competitor teardowns and quality test sets live in a private repository; never
add them here.

## Rules specific to Marshmemos

- Never copy code from GPL/AGPL or unlicensed projects, including the reference
  clones kept with the private research repository. Read them for ideas only.
- Never commit license signing keys, updater keys or API keys. The license
  public key is injected at build time through `MARSHMEMOS_LICENSE_PUBLIC_KEY`.
- Put new dictation logic in `marshmemos-core` when it doesn't need Tauri, with
  unit tests, and check it still type-checks for other platforms:
  `cargo check -p marshmemos-core --all-targets --target x86_64-pc-windows-msvc`
  and `--target aarch64-apple-darwin`.
- After changing prompts or guards, run the cleanup eval against a local model:
  `cargo run -p marshmemos-core --example eval_cleanup -- http://127.0.0.1:8091`
  (start `llama-server` first; see `src-tauri/src/local_ai.rs`). The built-in
  cases are a public sample; run the private test sets with
  `--cases <file.json>`, and never commit those files to this repository.

## Development Commands

**Prerequisites:**

- [Rust](https://rustup.rs/) (latest stable)
- [Bun](https://bun.sh/) package manager

**Core Development:**

```bash
# Install dependencies
bun install

# Run in development mode
bun run tauri dev
# If cmake error on macOS:
CMAKE_POLICY_VERSION_MINIMUM=3.5 bun run tauri dev

# Build for production
bun run tauri build

# Frontend only development
bun run dev        # Start Vite dev server
bun run build      # Build frontend (TypeScript + Vite)
bun run preview    # Preview built frontend
```

**Linting and Formatting (run before committing):**

```bash
bun run lint              # ESLint for frontend
bun run lint:fix          # ESLint with auto-fix
bun run format            # Prettier + cargo fmt
bun run format:check      # Check formatting without changes
bun run format:frontend   # Prettier only
bun run format:backend    # cargo fmt only
```

**Marshmemos Local AI (optional for development):**

```bash
bun run build:local-ai   # builds src-tauri/binaries/llama-server-<triple>
```

Debug builds find that binary automatically; release builds bundle it with
`bun run tauri build --config src-tauri/tauri.localai.conf.json`.

**Tests:**

```bash
cd src-tauri && cargo test --workspace   # app + marshmemos-core + marshmemos-license
```

**Model Setup (Required for Development):**

```bash
mkdir -p src-tauri/resources/models
curl -L -o src-tauri/resources/models/silero-vad-v6.2-F32.gguf https://huggingface.co/handy-computer/silero-vad-v6.2-gguf/resolve/main/silero-vad-v6.2-F32.gguf
```

For detailed platform-specific build setup, see [BUILD.md](BUILD.md).

## Architecture Overview

Marshmemos is a cross-platform desktop dictation application built with Tauri 2.x (Rust backend + React/TypeScript frontend).

### Marshmemos' dictation pipeline

1. `actions.rs` `TranscribeAction::start`: the shortcut starts recording and
   `smart::begin_context_capture` reads the frontmost app while it still has focus.
2. `stop`: command mode copies the selection first (`clipboard::capture_selection`);
   the audio is transcribed (Handy's engine).
3. `smart::process`: snippets (whole-utterance or placeholder-protected), the app's
   category and style (`marshmemos_core::style`), AI cleanup with the layered prompt
   (`marshmemos_core::prompt`) and output guards (`marshmemos_core::guard`), falling back
   to the transcript with a light rule-based style; then replacement rules.
4. Paste (Handy's `clipboard.rs`), history, notices.

Pro features (AI cleanup, styles, snippets, command mode) are gated by
`licensing::pro_available` (14-day trial, then an offline-verified license key).

### Backend Structure (src-tauri/src/)

- `lib.rs` - Main entry point, Tauri setup, manager initialization
- `managers/` - Core business logic:
  - `audio.rs` - Audio recording and device management
  - `model.rs` - Model downloading and management
  - `transcription.rs` - Speech-to-text processing pipeline
  - `history.rs` - Transcription history storage
- `audio_toolkit/` - Low-level audio processing:
  - `audio/` - Recording sink (VAD, levels, live streaming feed), output devices, WAV I/O
  - `vad/` - Voice Activity Detection (Silero VAD)
- `commands/` - Tauri command handlers for frontend communication
- `cli.rs` - CLI argument definitions (clap derive)
- `shortcut.rs` - Global keyboard shortcut handling
- `settings.rs` - Application settings management
- `notices.rs` - Reports background errors to the user (see [Error notices](#error-notices))
- `overlay.rs` - Recording overlay window (platform-specific)
- `signal_handle.rs` - `send_transcription_input()` reusable function
- `utils.rs` - Platform detection helpers
- `smart.rs` - Marshmemos: snippets, app-aware styles, AI cleanup, command mode
- `licensing.rs` - Marshmemos: trial and license key state
- `local_ai.rs` - Marshmemos: bundled llama-server and local model downloads
- `crates/marshmemos-capture/` - Marshmemos: records the mic and the computer's sound output (cpal:
  macOS process tap, Windows loopback, Linux PulseAudio monitor) to 16 kHz WAV tracks; used as
  `crate::meeting_capture`. CI's "Meeting capture" workflow records a tone on each OS
- `notes.rs` / `notes_store.rs` - Marshmemos: voice and meeting notes (recording, the
  background queue that transcribes and writes them up, SQLite store, webhook, `--mcp`,
  the two-way sync folder, which also takes in notes saved from Marshmemos Web in `../web/`)
- `commands/notes.rs` - Marshmemos notes commands; the pure logic (speech spans, "You"/"Others"
  transcript, note prompts, number checks, MCP protocol) is in `marshmemos_core::notes` and
  `marshmemos_core::mcp`
- `commands/marshmemos.rs` - Marshmemos settings commands

### Frontend Structure (src/)

- `App.tsx` - Main component with onboarding flow
- `components/` - React UI components:
  - `settings/` - Settings UI
  - `model-selector/` - Model management interface
  - `onboarding/` - First-run experience
  - `overlay/` - Recording overlay UI
  - `update-checker/` - App update notifications
  - `shared/`, `ui/`, `icons/`, `footer/` - Shared components
- `hooks/useSettings.ts` - Settings state management hook
- `stores/settingsStore.ts` - Zustand store for settings
- `bindings.ts` - Auto-generated Tauri type bindings (via tauri-specta)
- `overlay/` - Recording overlay window entry point
- `lib/notices.ts` - Maps each notice code to its text
- `stores/noticeStore.ts` - The one place notices are handled: what's active and what's on screen
- `components/notices/NoticePanel.tsx` - The one place notices are drawn, as a toast or the full list
- `lib/types.ts` - Shared TypeScript type definitions

### Key Architecture Patterns

**Manager Pattern:** Core functionality organized into managers (Audio, Model, Transcription) initialized at startup and managed via Tauri state.

**Command-Event Architecture:** Frontend → Backend via Tauri commands; Backend → Frontend via events.

**Pipeline Processing:** Audio → VAD → Whisper/Parakeet → Text output → Clipboard/Paste

**State Flow:** Zustand → Tauri Command → Rust State → Persistence (tauri-plugin-store)

### Technology Stack

**Core Libraries:**

- `transcribe-cpp` - Local speech recognition (Whisper, Parakeet, Moonshine, SenseVoice, etc.; GGML/GGUF) with GPU acceleration
- `handy-recorder` - Microphone capture: device selection, resampling to 16 kHz, failure detection
- `transcribe-cpp` (Silero VAD v6, CPU-only, in-process) / `earshot` - Voice Activity Detection
- `rdev` - Global keyboard shortcuts
- `rodio` - Audio playback for feedback sounds

### Application Flow

1. **Initialization:** App starts minimized to tray, loads settings, initializes managers
2. **Model Setup:** First-run downloads preferred Whisper model (Small/Medium/Turbo/Large)
3. **Recording:** Global shortcut triggers audio recording with VAD filtering
4. **Processing:** Audio sent to Whisper model for transcription
5. **Output:** Text pasted to active application via system clipboard

### Settings System

Settings are stored using Tauri's store plugin with reactive updates:

- Keyboard shortcuts (configurable, supports push-to-talk)
- Audio devices (microphone/output selection)
- Model preferences (Small/Medium/Turbo/Large Whisper variants)
- Audio feedback and translation options

### Single Instance Architecture

The app enforces single instance behavior — launching when already running brings the settings window to front rather than creating a new process. Remote control flags (`--toggle-transcription`, etc.) work by launching a second instance that sends args to the running instance via `tauri_plugin_single_instance`, then exits. If Marshmemos isn't running, the toggle flags start it and begin recording; `--cancel` does nothing.

## Error notices

`notices::raise` is the one way to report a failure that happens while the user isn't looking at the settings window. Don't add a new event, toast or overlay state for one. A new error should take a few lines and need no new UI.

**Adding a new error:**

1. Add a `NoticeCode` in `src-tauri/src/notices.rs`, with its level in `NoticeCode::level` and its title in `NoticeCode::tray_title`. **Error** means nothing came out, or Marshmemos can't do its job. **Warning** means the user got a result, but not the one they set up.
2. Add the title as `errors.<name>Title` in `src/i18n/locales/en/translation.json`, in Title Case and using the app's terms, then add the key to the other locales (`bun run check:translations` fails otherwise). The `Title` suffix is what makes `build.rs` give the tray `strings.<name>_title`. A dictation title has to fit the overlay pill, at most 215px of 12px text.
3. Map the code to its title and optional explanation in `NOTICE_DISPLAY` in `src/lib/notices.ts`. TypeScript won't compile until you do.
4. Call `notices::raise` where the failure happens, and regenerate `bindings.ts` by running the app in debug:

```rust
notices::raise(
    app,
    Notice::new(NoticeCode::PasteFailed, NoticeSource::Dictation),
);
```

**Rules:**

- Rust sends codes, never display strings. Use `with_detail` for what only Rust knows, such as a model name or a raw error.
- Marshmemos keeps one notice per `NoticeSource`, and a newer one replaces it. A notice ends when its source next succeeds or when the user dismisses it in the footer. When a source next succeeds, call `notices::clear` before raising anything about that session, or the clear wipes the session's own notice.
- A message from the frontend goes through `notify` in `stores/noticeStore.ts`, the app's only toast. Without a `key` it's a click's result and ends with its pop-up, such as a failed copy. With one it stays in the footer until dismissed or cleared, such as a file Marshmemos can't read. It's text the frontend already translated, so it needs no `NoticeCode`, and it doesn't show in the tray.
- A dictation notice replaces the overlay, so call `raise` instead of hiding the overlay. If a newer session owns the overlay by then, call `raise_without_overlay`.
- A raised notice pops up in the window as a toast. Its X dismisses the notice; otherwise the toast times out and the notice stays in the tray and footer, where the user can bring it back up. During onboarding it pops up below the top bar, and the footer lists it once onboarding ends. Only dictation notices show on the overlay.

## Internationalization (i18n)

All user-facing strings must use i18next translations. ESLint enforces this (no hardcoded strings in JSX).

**Adding new text:**

1. Add key to `src/i18n/locales/en/translation.json`
2. Use in component: `const { t } = useTranslation(); t('key.path')`

Other locales may lag behind: a missing key falls back to English at run time
(and in tray titles, see `build.rs`). `bun run check:translations` warns about
missing keys and fails only on extra keys or invalid JSON.

**File structure:**

```
src/i18n/
├── index.ts           # i18n setup
├── languages.ts       # Language metadata
└── locales/
    ├── en/translation.json  # English (source)
    ├── de/, es/, fr/, ja/, ru/, zh/, ...
    └── ...
```

For translation contribution guidelines, see [CONTRIBUTING_TRANSLATIONS.md](CONTRIBUTING_TRANSLATIONS.md).

## Code Style

**Rust:**

- Run `cargo fmt` and `cargo clippy` before committing
- Handle errors explicitly (avoid unwrap in production)
- Use descriptive names, add doc comments for public APIs

**TypeScript/React:**

- Strict TypeScript, avoid `any` types
- Functional components with hooks
- Tailwind CSS for styling
- Path aliases: `@/` → `./src/`

## CLI Parameters

Marshmemos supports command-line parameters on all platforms for integration with scripts, window managers, and autostart configurations.

**Implementation:** `cli.rs` (definitions), `main.rs` (parsing), `lib.rs` (applying), `signal_handle.rs` (shared logic)

| Flag                     | Description                                                    |
| ------------------------ | -------------------------------------------------------------- |
| `--toggle-transcription` | Toggle recording on/off; starts it if Marshmemos isn't running |
| `--toggle-post-process`  | Toggle recording with post-processing on/off                   |
| `--cancel`               | Cancel the current operation on a running instance             |
| `--start-hidden`         | Launch without showing the main window (tray icon visible)     |
| `--no-tray`              | Launch without system tray (closing window quits the app)      |
| `--debug`                | Enable debug mode with verbose (Trace) logging                 |
| `--mcp`                  | Serve notes to AI assistants over MCP (stdio, read-only)       |

**Key design decisions:**

- CLI flags are runtime-only overrides — they do NOT modify persisted settings
- Remote control flags work via `tauri_plugin_single_instance`: second instance sends args, then exits
- `send_transcription_input()` in `signal_handle.rs` is shared between signal handlers and CLI

## Debug Mode

Access debug features: `Cmd+Shift+D` (macOS) or `Ctrl+Shift+D` (Windows/Linux)

## Platform Notes

- **macOS**: Metal acceleration, accessibility permissions required for keyboard shortcuts. Meeting notes record the computer's sound through a Core Audio process tap (macOS 14.6+, "System Audio Recording" permission, `NSAudioCaptureUsageDescription` in `Info.plist`); test by hand with [docs/testing-meeting-notes.md](docs/testing-meeting-notes.md)
- **Windows**: Vulkan acceleration, code signing. Implicit Vulkan layers (overlays, capture hooks) are disabled for the Marshmemos process via `VK_LOADER_LAYERS_DISABLE=~implicit~` set in `main.rs`; opt out with `HANDY_KEEP_VULKAN_IMPLICIT_LAYERS=1` or by setting `VK_LOADER_LAYERS_DISABLE` yourself
- **Linux**: Vulkan, limited Wayland support, overlay uses GTK layer shell (disable with `HANDY_NO_GTK_LAYER_SHELL=1`)
- `HANDY_*` environment variables keep their upstream names (for example `HANDY_DISABLE_UPDATER=1` force-disables the self-updater).

## Troubleshooting

See the [Troubleshooting](README.md#troubleshooting) section in README.md.

## Commits

Use conventional commit prefixes (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`) and explain why, not what.
