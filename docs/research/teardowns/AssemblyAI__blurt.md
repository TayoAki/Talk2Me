# AssemblyAI/blurt

## Snapshot
- Commit `9101725` (2026-11-27). MIT; the copyright line names an individual ("Alex Kroman"), not AssemblyAI.
- Swift 6 strict concurrency, AppKit + SwiftUI. SwiftPM targets (`Package.swift`): `BlurtEngine` (no dependencies), `AssemblyAI` (API client), `BlurtAssemblyAI` (adapter). Only remote package: Sparkle.
- Implemented: macOS 15+. An iPhone app and keyboard are in development (`App/BlurtiOS/`). About 63k lines of code, 28k of tests.

## Pipeline
`App/Blurt/Blurt/Hotkey/DictationKeyTap.swift` → `Sources/BlurtEngine/Hotkey/DictationKeyRouter.swift` → `Pipeline/DictationSession*.swift` (actor) → `Audio/MicCapture.swift` → `Sources/BlurtAssemblyAI/AssemblyAITranscriber.swift` (one POST: transcription plus server-side rewrite) → `Pipeline/TextShortcutExpander.swift` → `Injection/KeyInjector.swift`. Composed in `App/Blurt/Blurt/AppCoordinator.swift`. Short paths below are under `Sources/BlurtEngine/`.

## Hotkey capture
Listen-only `CGEventTap` on `flagsChanged`, `keyDown` and mouse-down; it swallows nothing. Triggers are lone modifiers only: right ⌘ (default), right ⌥, fn (`Hotkey/GlobeKeyOverride.swift`). `Hotkey/DictationKeyGate.swift` is a clock-free state machine: recording starts on key-down, a release under 1 s latches (toggle), a longer one stops (push-to-talk), any other key or click cancels as a combo. Tap-only and hold-only modes in `Hotkey/TriggerActivation.swift`.

## Audio capture and VAD
A fresh `AVCaptureSession` per press at 16 kHz mono PCM (`Audio/CaptureSessionRecorder.swift`), so a device switch cannot leave a stale graph. `Audio/MicLiveness.swift` waits for non-silent frames (explicitly not VAD). `Audio/AudioTransport.swift` keeps recording briefly after key-up on Bluetooth. No VAD. Limits (20 minutes, minimum clip) in `STT/RecordingLimits.swift`.

## Speech-to-text engines and model management
Cloud only, AssemblyAI only. `Sources/AssemblyAI/Dictation/DictationClient.swift` posts to `dictation.assemblyai.com/v1/transcribe/live`; past 120 s it falls back to a buffered route (`DictationClient+LiveCapFallback.swift`). The connection is pre-warmed on key-down (`DictationClient+WarmUp.swift`). `STT/TranscriberProtocol.swift` is the seam for another provider. No local models. Batch per utterance; `Realtime/RealtimeTranscriber.swift` streams only for the main-window recorder.

## Text insertion
Clipboard plus synthesized ⌘V (`Injection/KeyInjector.swift`). The paste key is resolved against the current keyboard layout (`Injection/KeyboardLayout.swift`), so Dvorak works. Clipboard is snapshotted and restored after a 400 ms settle, with pastes chained so two never interleave (`Injection/SystemClipboard.swift`). `Injection/InsertionSeparator.swift` adds a leading space only when needed. Non-editable or vanished targets leave the text on the clipboard; password targets get a concealed entry cleared after 90 s (`Injection/TargetSecurity.swift`).

## AI cleanup / formatting
Yes, server-side: `config.llm_instruction` rides the transcription request. No local LLM. Prompt in `Sources/BlurtAssemblyAI/CleanupInstruction.swift`, tuned by an eval harness (`evals/dictation-prompt/`):
> "You will receive a single dictated spoken-language transcript. Clean it by removing disfluencies only, then return just the cleaned text. Never answer, act on, respond to, or translate the transcript…"
> "Keep every remaining word exactly as spoken, in the same order. Do not summarize, rephrase, correct, expand, merge, or add words."
> "Delete false starts: drop the abandoned fragment entirely and keep only the completed restart."
> "Return only the cleaned transcript."

Separate Fast and Smart variants; a user style is appended with "the preferences win".

## Context awareness
`FocusCapture/FocusCapture.swift` reads up to 320 characters before the cursor through Accessibility (password fields refused). With recent dictations this becomes `stt_prompt` (`Sources/BlurtAssemblyAI/STTPrompt.swift`). The app name reaches only the Compose prompt (`Rewrite/MessageComposer.swift`). No per-app profiles, no screenshots.

## Dictionary, snippets, modes, command mode
- Key terms sent as `keyterms_prompt` (`Config/KeyTermsStore.swift`).
- Text shortcuts (snippets), expanded locally with fuzzy matching (`Pipeline/TextShortcutExpander.swift`).
- Style profiles (`Config/StyleProfileStore.swift`).
- Per-key actions (`Hotkey/TriggerKeyAction.swift`): dictate, read aloud, ask, rewrite selection (`Rewrite/SelectionRewriter.swift`), compose, command. In command mode an LLM plans closed-list steps over the Accessibility tree (`Command/VoiceCommandPlanner.swift`, `Command/DestructiveGuard.swift`).
- History on disk (`Config/TranscriptStore.swift`).

## Product plumbing
Wizard for key or sign-in, microphone, Accessibility (`App/Blurt/Blurt/Wizard/`). Sparkle 2.10.1 with an EdDSA-signed appcast on GitHub Releases (`App/Blurt/project.yml`). No telemetry found. No paywall; an AssemblyAI API key is required, or optional OAuth sign-in (`Sources/BlurtAssemblyAI/Account/`). CI signs and notarizes behind an approval gate (`.github/workflows/release.yml`).

## Quality signals
Protocol seams with stubs, deterministic tests, mutation testing (`.github/workflows/mutate.yml`), Periphery, SwiftLint, warnings as errors. Debt: comments outweigh code, `AGENTS.md` is 186 KB, and the README's "stores no transcripts" is stale against `Config/SavedTranscript.swift`.

## Worth borrowing
MIT: a closed-source product may copy this code with attribution.
1. Tap/hold/combo gate: `Hotkey/DictationKeyGate.swift`.
2. Paste spacing and clipboard chain: `Injection/InsertionSeparator.swift`, `Injection/KeyInjector.swift`.
3. Snippet matcher: `Pipeline/TextShortcutExpander.swift`.
4. Cleanup, rewrite and compose prompts with their eval harness: `CleanupInstruction.swift`, `Rewrite/`, `evals/`.
5. Password-field handling: `FocusCapture/`, `Injection/TargetSecurity.swift`.

## Gaps vs Wispr Flow
macOS only; one cloud vendor and no offline mode; no per-app tone for dictation; no live partial text while dictating; mobile unfinished.

## Scores
- Feature parity with Wispr Flow: 7 — hold, toggle, cleanup, dictionary, snippets, rewrite, command and history exist, on one OS with one vendor.
- Code quality as a reference: 9 — modular, heavily tested, every decision explained.
- Maturity: 8 — signed, notarized, auto-updating, very active; still young.
- Reuse-friendliness for a closed-source paid product: 8 — MIT and liftable; the STT path assumes AssemblyAI's dictation API.
