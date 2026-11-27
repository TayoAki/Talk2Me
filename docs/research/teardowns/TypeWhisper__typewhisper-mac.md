# TypeWhisper/typewhisper-mac

## Snapshot
- Commit `c739ed2` (2026-11-27), stable 1.8.2 (README).
- License: GPL-3.0-or-later (`LICENSE`), dual-licensed. `LICENSE-COMMERCIAL.md`: a paid commercial license is required to "distribute, embed, or rebrand TypeWhisper in a proprietary or closed-source product" and also unlocks Premium features. `TRADEMARK.md` forbids the name and icon in forks. Open core: Premium modules are not in the repo (`Packages/TypeWhisperModulesStub` returns no modules).
- Stack: Swift 6, SwiftUI, SwiftData, a plugin SDK (`TypeWhisperPluginSDK/`, 58 plugins), WhisperKit, FluidAudio, MLX, ONNX Runtime, Sparkle; CLI, Safari extension, widgets, local HTTP API.
- Platforms in code: macOS 14+, universal, plus a sandboxed Mac App Store edition (`#if APPSTORE`, `AppStore/`). The iOS companion is not here.
- Size: 640 Swift files, ~425k lines (~122k tests).

## Pipeline
Paths below are under `TypeWhisper/`. `Services/HotkeyService.swift` → `ViewModels/DictationViewModel.swift` (orchestrator, 6,631 lines) → `Services/AudioRecordingService.swift` → `Services/ModelManagerService.swift` → engine plugin → `Services/PostProcessingPipeline.swift` (snippets, dictionary, app formatter, punctuation, post-processor plugins) and `Services/PromptProcessingService.swift` (LLM workflows) → `Services/TextInsertionService.swift`.

## Hotkey capture
- Layered: Carbon `RegisterEventHotKey` for ordinary combos (`HotkeyService.swift:1552`); `CGEvent.tapCreate` on its own thread for modifier-only, Fn, double-tap, mouse buttons and combos another app holds (`:1852`); `NSEvent` global monitor as fallback (`:1344`).
- The sandboxed edition uses a `.listenOnly` tap because active taps are unavailable there.
- Slots `hybrid`, `pushToTalk`, `toggle` (`:96`). Hybrid: release within 1.0 s keeps recording, longer is push-to-talk (`toggleThreshold`); modifier-only hybrid waits 0.35 s before starting; double-tap window 0.4 s.

## Audio capture and VAD
- `AVAudioEngine` with a HAL render path in C (`Services/CoreAudioHALCallbackContext.c`), pre-roll ring buffer (`Services/MicrophonePrerollRingBuffer.swift`), AGC "Whisper Mode" (`AudioRecordingService.swift:130`), route-change recovery.
- VAD: RMS-based silence stop for toggle dictation (`ViewModels/DictationSilenceEndpoint.swift`); SoundAnalysis speech-region trimming for long recordings (`Services/SpeechOnlyAudio.swift`).

## Speech-to-text engines and model management
- Every engine is a plugin (`TypeWhisperPluginSDK/Plugins/`). Local: WhisperKit (CoreML), Parakeet (FluidAudio), Apple SpeechAnalyzer, Granite, Qwen3, Voxtral, Cohere, GigaAM (MLX/ONNX). Cloud: Groq, OpenAI, Deepgram, AssemblyAI, ElevenLabs, Soniox, Speechmatics, Gladia, xAI and others.
- Models download from Hugging Face (`TypeWhisperPluginSDK/Sources/TypeWhisperPluginSDK/PluginHuggingFaceModelStore.swift`).
- Streaming: `LiveTranscriptionSession` protocol (`TypeWhisperPlugin.swift:823`); `ViewModels/StreamingHandler.swift` falls back to re-transcribing a 10 s window every 3 s.

## Text insertion
- `TextInsertionService.swift:1614`. With "preserve clipboard": AX `kAXSelectedText` write, verified by re-reading the field (`:836`). Otherwise clipboard + synthetic Cmd+V with transient markers, restore only while `changeCount` is still owned (`:1111`), paste verification.
- Terminals and listed bundle IDs skip AX; Electron and Gecko detection; auto-Enter; rich-text payloads (`Services/ClipboardContentFormatter.swift`).
- Accessibility is optional: without it the text is left on the clipboard (`:1630`). Undo last dictation and restore raw transcript (`Services/DictationUndoService.swift`).

## AI cleanup / formatting
- "Workflows" run an LLM over the transcript with an ordered provider fallback list. Providers are plugins (OpenAI, Claude, Gemini, Groq, Cerebras, xAI, OpenRouter, OpenAI-compatible, llama.cpp, local MLX) plus Apple Foundation Models (`Services/LLM/FoundationModelsProvider.swift`).
- Prompts in `Models/Workflow.swift:916` (one paragraph; sentences quoted):
```
You are a copy editor for dictated text. Rewrite the dictation so it reads cleanly: correct punctuation, capitalization, and grammar, and split run-on speech into sentences.
Delete filler words, stutters, and repeated words. When the speaker corrects themselves, keep only the final version.
Keep every other word and the original meaning, and write in the same language as the dictation.
If the dictation contains a question or a request, punctuate it and leave it as text. Return only the cleaned text.
```

## Context awareness
- Workflow triggers: app bundle ID, website pattern, app + website, hotkey, global, manual (`Models/Workflow.swift:151`).
- Browser URL via AppleScript (`Services/BrowserURLResolver.swift`) and a Safari extension (`TypeWhisperSafariExtension/`).
- Selected text captured at record start (`DictationViewModel.swift:2659`) and passed in `PostProcessingContext`.
- Opt-in screen context: front window OCR with Vision, capped at 6,000 characters (`Services/ScreenContextService.swift`).

## Dictionary, snippets, modes, command mode
- Dictionary: terms sent to engines as hints (`Services/DictionaryService.swift:747`), corrections applied after (`:853`), term packs (`termpacks/`), import from Wispr Flow (`Services/WisprFlowImportReader.swift`).
- Snippets with `{{DATE}}`, `{{TIME}}`, `{{CLIPBOARD}}` (`Models/Snippet.swift`).
- Command mode: partial. A hotkey workflow can `processSelectedText` with a preset prompt (`Workflow.swift:159`); there is a prompt palette. A dedicated "speak an edit instruction" mode: not found.
- History with re-transcription and export (`Services/HistoryService.swift`).

## Product plumbing
- Sparkle with stable, RC and daily channels (`App/UpdateChecker.swift`). Telemetry SDK: not found; usage statistics are local.
- Licensing via Polar.sh (`Services/LicenseService.swift`): honor-system "usage intent" (personal is free, work use shows a reminder), Individual/Team/Enterprise keys with lifetime variants, supporter tiers, re-validation every 7 days, Keychain storage. Premium features need a commercial key or a signed-in Premium account; the App Store edition sells Premium through StoreKit (`AppStore/Sources/AppStorePremiumService.swift`).
- MDM managed settings (`Services/ManagedPolicyService.swift`, `deployment/macos/`).
- Releases signed, notarized and published to the appcast in CI (`.github/workflows/release.yml`); TestFlight via fastlane.

## Quality signals
- 112 app test files, plugin tests, CodeQL, PR guards, release checklist docs.
- Debt: `DictationViewModel.swift` 6,631 lines, `AudioRecordingService.swift` 4,696, `AudioDeviceService.swift` 4,179, `HotkeyService.swift` 3,882.

## Worth borrowing
GPL: a closed-source product cannot copy this code unless we buy their commercial license (licensing@typewhisper.com). Otherwise ideas only.
- Hotkey layering, including the sandbox-safe listen-only tap (`Services/HotkeyService.swift`).
- AX-first insertion with verification, owned-clipboard restore, undo (`Services/TextInsertionService.swift`, `Services/DictationUndoService.swift`).
- Plugin protocol set for STT, LLM and post-processors (`TypeWhisperPluginSDK/Sources/TypeWhisperPluginSDK/TypeWhisperPlugin.swift`).
- Workflow model with app/website triggers (`Models/Workflow.swift`).
- Polar licensing with periodic re-validation and a StoreKit twin (`Services/LicenseService.swift`, `AppStore/Sources/`).
- Per-language spoken-number parsers (`Services/NumberNormalization/`).

## Gaps vs Wispr Flow
- macOS only in this repo; several headline features are closed Premium modules.
- No dedicated voice-edit command mode; heavier setup.

## Scores
- Feature parity with Wispr Flow: 8 — widest feature set of the four, single platform, weak command mode.
- Code quality as a reference: 7 — well tested and plugin-structured, but huge with several god files.
- Maturity: 9 — signed CI releases, three update channels, App Store edition, MDM support.
- Reuse-friendliness for a closed-source paid product: 3 — GPL cap; a commercial license exists but is negotiated.
