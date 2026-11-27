# Starmel/OpenSuperWhisper

## Snapshot
- Commit `c8e6fe7` (2026-09-07). The Xcode project still says `MARKETING_VERSION = 0.1.0`; the release script stamps the real version.
- License: MIT (`LICENSE`, "Copyright (c) 2024 OpenSuperWhisper"). No third-party notices file. Submodules are whisper.cpp and huacnlee/autocorrect (`.gitmodules`); Swift packages are FluidAudio, GRDB and KeyboardShortcuts (`Package.resolved`). Their licenses are not vendored here, so check each before copying. A 77 MB `ggml-tiny.en.bin` and a Silero VAD model are committed to the repo.
- Stack: Swift and SwiftUI in an Xcode project, whisper.cpp as a CMake static library (`libwhisper/`) with a Swift wrapper (`OpenSuperWhisper/Whis/`), and a Rust `cdylib` over autocorrect (`libautocorrect/`).
- Platforms: macOS 14+, Apple silicon only (`EXCLUDED_ARCHS = x86_64` in `project.pbxproj`).
- Size: ~12.1k lines of app Swift, ~4k lines of tests.
- `agent/` is a Python issue-fixing bot (Aider plus OpenRouter), unrelated to the product.

## Pipeline
`ShortcutManager.swift` → `Indicator/IndicatorWindowManager.swift` → `AudioRecorder.swift` + `PCMRecording.swift` → `TranscriptionService.swift` → `Engines/WhisperEngine.swift` or `Engines/FluidAudioEngine.swift` → optional CJK autocorrect (`Utils/AutocorrectWrapper.swift`) → `Indicator/IndicatorWindow.swift:319` (`insertText`) → `Utils/ClipboardUtil.swift` → GRDB store (`Models/Recording.swift`).

## Hotkey capture
- Key combinations use sindresorhus/KeyboardShortcuts, default Option-backtick (`ShortcutManager.swift:11`).
- A single modifier key uses a listen-only `CGEvent.tapCreate` on flagsChanged, telling left from right with `NX_DEVICE*` masks and supporting Fn (`ModifierKeyMonitor.swift:86,142`).
- Middle and extra mouse buttons use a consuming tap (`MouseButtonMonitor.swift`).
- The three trigger types are mutually exclusive.
- One binding serves hold and toggle: key-down starts, and if the key is still down after 0.3 s the key-up stops; a short press toggles (`ShortcutManager.swift:23,143-212`). No double tap. Escape cancels.
- macOS only, so no Wayland.

## Audio capture and VAD
`AVAudioEngine` input tap converted to 16 kHz Int16 WAV with samples also kept in memory (`PCMRecording.swift`). The app switches the system default input to the chosen microphone and restores it afterwards (`AudioRecorder.swift:313-338`), and shows a "connecting" state for Bluetooth and Continuity microphones (`MicrophoneService.swift:120-184`). VAD is offline only: the bundled Silero v5.1.2 model strips non-speech before Whisper decodes (`Engines/WhisperEngine.swift:63,192,387`). No auto-stop on silence.

## Speech-to-text engines and model management
Local only; no cloud STT code found.
- whisper.cpp with `useGPU = true` and flash attention (`Whis/WhisperContextParams.swift`). Models are large-v3-turbo (full, q8, q5) and an ivrit.ai Hebrew fine-tune, downloaded from Hugging Face (`Settings.swift:572`) into Application Support (`WhisperModelManager.swift:131`). No checksum verification seen.
- Parakeet v2/v3 through FluidAudio (Core ML), which handles its own downloads (`Engines/FluidAudioEngine.swift`).
- Batch only. Streaming is an unchecked TODO in `Readme.md`, so the README's "real-time" means record-then-transcribe.
- Whisper state is initialised when recording starts to cut latency (`AudioRecorder.swift:199`). Settings expose initial prompt, beam search and temperature.

## Text insertion
Clipboard plus Cmd-V posted to `.cghidEventTap` (`Utils/ClipboardUtil.swift:34,72`). The V keycode is resolved per layout, with a special case for "Dvorak - QWERTY ⌘". Every pasteboard type is saved and restored after 1.5 s only if `changeCount` is unchanged (`ClipboardUtil.swift:12,168`). Options: keep the text on the clipboard, copy only, add a space after a sentence. No Accessibility insertion.

## AI cleanup / formatting
None. No LLM, provider or prompt code was found (searched for openai, llm, ollama, chat/completions). The only post-processing is rule-based CJK/Latin spacing through the Rust autocorrect library (`libautocorrect/src/lib.rs`). There is no prompt to quote.

## Context awareness
None. Accessibility is used only to find the caret rectangle so the recording indicator appears near the text field (`Utils/FocusUtils.swift:72,160`).

## Dictionary, snippets, modes, command mode
None of these exist. The nearest thing is Whisper's initial prompt setting (`Utils/AppPreferences.swift:81`). Custom dictionary and "agent mode" are open TODOs in `Readme.md`.

## Product plumbing
- Onboarding picks and downloads a model and a shortcut style (`Onboarding/OnboardingView.swift`). `PermissionsManager.swift` polls microphone, Accessibility and Input Monitoring (`IOHIDCheckAccess`) and deep-links to System Settings.
- No in-app updater found; distribution is Homebrew and GitHub releases.
- No telemetry, account, licence or paywall code found.
- Releases are built by hand with `make_release.sh` and `notarize_app.sh` (Developer ID, `notarytool`, DMG).
- History is a real feature: searchable recordings with retention and failed-audio preservation (`Models/Recording.swift:205,418,503`), plus a drag-and-drop file queue (`TranscriptionQueue.swift`).

## Quality signals
20 test files with 238 test functions, including long-form audio fixtures, but CI only runs a build (`.github/workflows/build.yml`, `run.sh`). Debt: `Settings.swift` is 1,860 lines and `ContentView.swift` 1,387; logging is 72 `print` calls; the entitlements file carries sandbox exceptions while the sandbox is off; a model binary lives in git.

## Worth borrowing
MIT: a closed-source commercial product may copy this code with attribution.
1. Layout-aware Cmd-V and guarded clipboard restore: `OpenSuperWhisper/Utils/ClipboardUtil.swift`.
2. Left/right modifier and Fn detection with hold-or-toggle on one key: `ModifierKeyMonitor.swift`, `ShortcutManager.swift`.
3. Engine protocol with Whisper and Parakeet behind it: `Engines/TranscriptionEngine.swift`, `Engines/WhisperEngine.swift`, `Engines/FluidAudioEngine.swift`.
4. Silero VAD gating and speech stitching before Whisper: `Engines/WhisperEngine.swift:192-206,387`.
5. Caret-anchored indicator placement with AX timeouts: `Utils/FocusUtils.swift`.
6. Microphone handling for Bluetooth and Continuity devices: `MicrophoneService.swift`.

## Gaps vs Wispr Flow
No AI cleanup, context awareness, dictionary, snippets or command mode. No streaming. No auto-update. Apple silicon macOS only. No mobile app.

## Scores
- Feature parity with Wispr Flow: 3 — solid local dictation with history, none of the AI layer.
- Code quality as a reference: 5 — clear engine split and good tests, but large view files and print logging.
- Maturity: 5 — notarized releases and Homebrew, yet manual releases, no updater, tests not run in CI.
- Reuse-friendliness for a closed-source paid product: 7 — MIT and small, liftable utilities; dependencies need their own licence check.
