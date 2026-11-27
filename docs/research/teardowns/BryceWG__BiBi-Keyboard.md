# BryceWG/BiBi-Keyboard

## Snapshot
- Commit `e8ba624` (2026-11-22, version 4.7.0).
- License: Apache-2.0 (`LICENSE`). Two catches. (1) Open core: "BiBi Keyboard Pro" is a separate closed Play Store app (`com.brycewg.asrkb.pro`, one-time $5.49); `ui/settings/compose/screens/ProPaywallScreen.kt` lists hotwords, input context, per-app prompts, continuous mode and regex as Pro-only. (2) `NOTICE`: the bundled TEN VAD is "Apache 2.0 with additional conditions" — it may not be deployed to compete with Agora.
- Stack: Kotlin, Compose + Views, OkHttp, sherpa-onnx AAR (`app/libs/`), DashScope SDK, Shizuku/libsu. Android 8+ (minSdk 26).
- Size: single `:app` module, 588 Kotlin files, ~147k lines. Comments are mostly Chinese.

Paths below are under `app/src/main/java/com/brycewg/asrkb/`.

## Pipeline
Hold mic (`ime/MicGestureController.kt`) → `ime/AsrSessionManager.kt` builds an engine → `asr/AudioCaptureManager.kt` → streaming or file ASR (`asr/*AsrEngine.kt`) → `onPartial` → `ime/DictationTextSession.kt` (composing text) → `onFinal` → `ime/DictationUseCase.kt` → `ime/PostprocessPipeline.kt` (punctuation trim, optional LLM with typewriter streaming) → commit → history.

## Keyboard extension architecture
- `ime/AsrKeyboardService.kt` extends `InputMethodService`: a voice-first panel (mic, punctuation, numpad, clipboard, AI edit). No QWERTY typing keyboard found.
- Floating ball for use beside other IMEs: `ui/floating/FloatingAsrService.kt` (`TYPE_APPLICATION_OVERLAY`, needs `SYSTEM_ALERT_WINDOW`) with insertion through `ui/AsrAccessibilityService.kt` (`ACTION_SET_TEXT`, clipboard-paste fallback).
- Keep-alive via foreground service, Shizuku or root (`ui/floating/`).
- Extra entry points: system `RecognitionService` (`api/AsrRecognitionService.kt`), AIDL (`api/ExternalSpeechService.kt`), and an LSPosed bridge into third-party IMEs (`imebridge/`).
- Permissions: `RECORD_AUDIO`, `FOREGROUND_SERVICE_MICROPHONE`, overlay, accessibility.

## Audio capture and VAD
`AudioRecord`, 16 kHz mono PCM16, 200 ms chunks read in 40 ms slices, `VOICE_RECOGNITION` source with fallback to `MIC` after a two-frame probe (`asr/AudioCaptureManager.kt`). Auto-stop on silence uses TEN VAD with tunable endpointing (`asr/VadDetector.kt`, `VadEndpoint.kt`, `VadTuning.kt`). Also a denoiser and Bluetooth headset routing.

## Speech-to-text engines and model management
`asr/AsrVendor.kt` lists 21 vendors.
- Cloud: Volcengine, SiliconFlow, ElevenLabs, OpenAI (file and realtime), OpenRouter, DashScope, Gemini, Soniox, StepAudio, Zhipu, Cohere, MiMo, Tencent, DeepSeek.
- Local via sherpa-onnx: SenseVoice, FunASR Nano, Qwen3-ASR, Parakeet, GigaAM, FireRedASR, X-ASR (`asr/AsrLocalModelCatalog.kt`).
- Models download in a foreground service from the project's GitHub Releases, with a mirror option (`store/DownloadMirrorConfig.kt`) and integrity checks (`asr/LocalModelIntegrity.kt`).
- Streaming, pseudo-streaming and batch all exist. A primary and a backup engine can race (`asr/ParallelAsrEngine.kt`).

## Text insertion
`ime/InputConnectionHelper.kt` wraps `InputConnection`. `ime/DictationTextSession.kt` writes partials with `setComposingText` and the final with `commitText`, tracks the composing range through `onUpdateSelection`, and invalidates itself if the field changes. Undo snapshots (`ime/UndoManager.kt`), "revert AI polish", optional auto-Enter.

## AI cleanup / formatting
`asr/LlmPostProcessor.kt` (2,010 lines); 14 cloud vendors in `asr/LlmVendor.kt` (OpenAI, Gemini, DeepSeek, Groq, Cerebras, custom endpoint and others, plus a free SiliconFlow tier whose key is injected at build time as `SF_FREE_API_KEY`). No on-device LLM found. Prompts are localized string resources in `app/src/main/res/values/strings_llm.xml`. Default "General Post-processing" preset, verbatim (English resource):
> "You are a top-tier ASR (Automatic Speech Recognition) post-processing expert."
> "Remove filler words: Completely remove meaningless fillers, hesitations, and verbal tics."
> "Merge repetitions and self-corrections: When the speaker repeats words/phrases or self-corrects, keep only the final and clearest intent."
> "Preserve meaning: Stay faithful to the speaker’s original intent. Do not add new information. Keep the original tone; no forced formalization."
> "Output only the final corrected text."

`asr/PromptSelector.kt` can ask a classifier model to pick the preset.

## Context awareness, dictionary, snippets, modes
- Dictionary (hotwords), input context and per-app prompts: advertised for Pro, not found in this repo.
- Modes: presets for general, polish, translate, key points, to-do (`store/PromptPresetDefaults.kt`); voice-command editing (`ime/AiEditUseCase.kt`).
- Chinese number normalization (`asr/ChineseItn*.kt`).
- History: SQLite plus cached audio, with re-run (`store/AsrHistoryDatabase.kt`, `AsrHistoryAudioStore.kt`).
- Snippets: not found.

## Product plumbing
Onboarding in `ui/setup/OnboardingGuideActivity.kt`. Distribution: GitHub Releases APK with an in-app updater (`ui/update/`); Pro on Google Play. No accounts, no billing code here (promo screen only); users bring API keys. Telemetry: opt-in anonymous daily report to a PocketBase server — device model, ASR vendor, durations, character counts, no text (`analytics/AnalyticsManager.kt`).

## Quality signals
109 test files, mostly on ASR routing; ktlint. The only workflow builds a release on version bump; no PR test workflow found. Oversized files (`store/Prefs.kt` 2,652 lines).

## Worth borrowing
Apache-2.0: a closed-source commercial product may copy this code with attribution and NOTICE; swap out TEN VAD.
1. Composing-text ownership model: `ime/DictationTextSession.kt`.
2. Engine interface and primary/backup arbitration: `asr/AsrEngine.kt`, `asr/ParallelAsrEngine.kt`.
3. Floating ball plus accessibility insertion: `ui/floating/`, `ui/AsrAccessibilityService.kt`.
4. Endpoint tuning: `asr/VadEndpoint.kt`, `asr/VadTuning.kt`.
5. Capture warm-up and bad-source fallback: `asr/AudioCaptureManager.kt`.
6. System voice provider: `api/AsrRecognitionService.kt`.

## Gaps vs Wispr Flow mobile
No dictionary or app context in the open code, no accounts or sync, API-key setup, no typing keyboard, China-first vendor defaults, cleanup is opt-in.

## Scores
- Feature parity: 7 — any-app voice IME with streaming, LLM polish and history; dictionary and context are held back for Pro.
- Code quality as a reference: 6 — clear use-case split and tests, but one module, huge files, Chinese comments.
- Maturity: 8 — v4.7.0, frequent releases, large vendor matrix, paid Pro sibling.
- Reuse-friendliness: 7 — Apache-2.0 and useful classes, offset by monolith coupling and the TEN VAD terms.
