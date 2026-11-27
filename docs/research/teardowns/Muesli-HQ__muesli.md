# Muesli-HQ/muesli

## Snapshot
- Commit `bd3c666` (2026-11-25), version 0.8.6 (`scripts/build_native_app.sh`).
- License: MIT (`LICENSE`, standard text). `NOTICE` lists Apache-2.0 code vendored from FluidAudio (`native/MuesliNative/Sources/MuesliCore/Qwen3ASR/`) and Apache-2.0 `native/AIElementsSwift`. Model weights have their own licenses (Parakeet Redux is CC BY 4.0); the project's fine-tuned cleanup models on Hugging Face are not covered by the repo's MIT text.
- Stack: Swift/SwiftUI/AppKit, SwiftPM only, FluidAudio, a WhisperKit fork, MLX, a llama.cpp wrapper (LLM.swift fork), SQLite, Sparkle, TelemetryDeck.
- Platforms in code: macOS 14.2+, Apple Silicon. The iPhone app it syncs with is not in the repo.
- Size: 709 Swift files, ~273k lines (~100k tests); mostly meetings and experiments.

## Pipeline
Paths below are under `native/MuesliNative/Sources/MuesliNativeApp/`. `HotkeyMonitor.swift` → `MuesliController.swift` (`handleStart` `:13989`, `handleStop` `:14330`) → `MicrophoneRecorder.swift` or `StreamingMicRecorder.swift` → `TranscriptionRuntime.swift` and a backend → `FillerWordFilter.swift` → `../MuesliCore/CustomWordMatcher.swift` → optional LLM cleanup (`Qwen3PostProcessor.swift`, `TranscriptCleanupClient.swift`) → per-app output rules (`DictationAppFormatting.swift`) → `PasteController.swift`.

## Hotkey capture
- No event tap. `NSEvent` global and local monitors for `flagsChanged`/`keyDown`/`keyUp` (`HotkeyMonitor.swift:234`); Carbon `RegisterEventHotKey` for key combinations (`:642`).
- Bare modifier key: hold to talk after a 250 ms threshold (configurable, `HotkeyTriggerTiming`), with the mic prepared before it elapses. Double-tap within 0.35 s starts hands-free.
- Combinations are `toggle` or `pushToTalk` (`CombinationActivation`). Escape cancels. Its own synthetic key events are marked and ignored.

## Audio capture and VAD
- Standard dictation records a 16 kHz file with `AVAudioRecorder`, using metering for first-speech and no-audio detection (`MicrophoneRecorder.swift`). Streaming uses `AVAudioEngine` (`StreamingMicRecorder.swift`).
- Startup watchdog and failed-dictation recovery with retained audio (`DictationStartupWatchdog.swift`, `DictationRecoveryStore.swift`).
- VAD (FluidAudio `VadManager`) is used for meeting chunking, not dictation endpointing (`StreamingVadController.swift`).

## Speech-to-text engines and model management
- Local: Parakeet via FluidAudio CoreML (`FluidAudioBackend.swift`), Nemotron 3.5 streaming (`Nemotron35StreamingBackend.swift`), WhisperKit CoreML (`WhisperCppBackend.swift`, despite the name), Qwen3 ASR, SenseVoice, Cohere, Bodhan (CoreML + MLX), MedASR, Apple SpeechAnalyzer. Catalog in `Models.swift:20`.
- Cloud: OpenAI and OpenRouter only (`DictationProvider.swift`, `OpenAITranscriptionClient.swift`).
- Downloads on demand from Hugging Face or a project mirror (`../MuesliCore/ModelDownloadCoordinator.swift`).
- Streaming: `StreamingDictationController.swift` feeds 2.24 s chunks to a streaming RNNT model (macOS 15+).

## Text insertion
- `PasteController.swift`, documented in `docs/dictation-paste-pipeline.md`. A `ClipboardTransaction` snapshots the clipboard with its generation, stages the text, dispatches paste, and restores only while it still owns that generation.
- Two dispatch strategies: synthetic Cmd+V, or pressing the target app's own Paste menu item through Accessibility (`performTargetPasteCommand`, `:393`), located by shortcut so it works in any locale.
- Live dictation at the cursor: partial text is written into the focused field and revised, verified after each step (`LiveDictationTextTarget.swift`, `LiveDictationKeyboardInput.swift`).

## AI cleanup / formatting
- Deterministic filler removal first, then optional LLM cleanup: local GGUF or MLX models including the project's own fine-tunes (`Models.swift:1679`), or OpenAI, Anthropic, OpenRouter, ChatGPT sign-in, Ollama, LM Studio, custom.
- Prompt: `MuesliCleanupV2Prompt.swift` (same text as the editable default at `Models.swift:1733`):
```
Clean up speech-to-text transcription. Only make changes when there is a clear error. If the text is already correct, output it exactly as-is.
The user input may include an <APP-CONTEXT> section with focused app, document, URL, selected text, or OCR screen text. Use it only to resolve obvious transcription errors, names, acronyms, and formatting intent. Never copy app context into the output unless the user dictated it.
You may: fix obvious misspellings, remove filler words (um, uh, like), apply 'scratch that' deletions, and format numbered or bullet lists when dictated.
Do not: paraphrase, reword, add words, remove meaningful words, change the meaning in any way, wrap the output in markdown, code fences, tags, labels, or commentary, or repeat the output more than once. Preserve the speaker's original phrasing.
```
- An output guard returns the raw transcript if the model leaks context tags, returns nothing, or returns more than three times the input (`guardResult`).

## Context awareness
- `ScreenContextCapture.swift` (`DictationContextCapture`): app, document, browser URL, selected text and text before the cursor via Accessibility; optional window OCR. Sent to cleanup as `<APP-CONTEXT>`, capped at 1,200 characters.
- Per-app rules change output only (lowercase, drop final period), never the prompt (`DictationAppFormatting.swift`). No per-app tone or prompt profiles.

## Dictionary, snippets, modes, command mode
- Dictionary: words and replacement pairs, exact then Jaro-Winkler matching (`../MuesliCore/CustomWordMatcher.swift`); suggestions from the user's later edits (`DictationCorrectionMonitor.swift`); JSON import/export.
- Snippets: not found.
- Command mode: "Quill" (experimental) takes a spoken instruction and returns `reply`, `replace` or `insert` for the selection or cursor (`QuillAssistant.swift`).
- History in SQLite (`../MuesliCore/DictationStore.swift`), text synced through CloudKit (`MuesliCKSyncEngine.swift`).

## Product plumbing
- Onboarding with Accessibility guide (`OnboardingFlow.swift`, `AccessibilityPermissionGuideController.swift`).
- Sparkle; appcast in `docs/appcast.xml`.
- TelemetryDeck analytics, on by default when the build has an app ID, opt-out in About (`TelemetryPrivacy.swift`).
- No license key, trial or paywall.
- Release scripts sign with Developer ID, notarize app and DMG, and generate the appcast (`scripts/release.sh`, `scripts/notarize_app.sh`).

## Quality signals
- 233 test files; CI in `.github/workflows/ci.yml`; many design docs in `docs/`.
- Debt: `MuesliController.swift` is 15,814 lines and owns almost all orchestration.

## Worth borrowing
MIT: a closed-source commercial product may copy this code with the copyright notice kept (Apache-2.0 notices for the vendored parts).
- Clipboard transaction and AX menu paste (`PasteController.swift`, `docs/dictation-paste-pipeline.md`).
- Hold / double-tap / toggle state machine without an event tap (`HotkeyMonitor.swift`).
- Cleanup prompt plus output guard (`MuesliCleanupV2Prompt.swift`, `Qwen3PostProcessor.swift`).
- LLM-free cleanup: `FillerWordFilter.swift`, `../MuesliCore/CustomWordMatcher.swift`.
- Context capture (`ScreenContextCapture.swift`).
- Release, notarization and appcast scripts (`scripts/`).

## Gaps vs Wispr Flow
- No snippets, no per-app tone profiles, command mode is experimental.
- Cloud STT limited to two providers; Apple Silicon Macs only.

## Scores
- Feature parity with Wispr Flow: 7 — hold, hands-free, cleanup, context, dictionary, history; no snippets, experimental command mode, one platform.
- Code quality as a reference: 5 — good small components and tests around a 15.8k-line controller.
- Maturity: 7 — pre-1.0 but signed, notarized, auto-updating, with CI.
- Reuse-friendliness for a closed-source paid product: 8 — MIT and several self-contained files; orchestration is not liftable.
