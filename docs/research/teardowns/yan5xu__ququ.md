# yan5xu/ququ

## Snapshot
- Commit `2a8fede`, dated 2025-10-08: no commits for over a year.
- License: `LICENSE` is Apache-2.0 ("Copyright 2025 蛐蛐(QuQu)开发团队"), but `package.json` declares `"license": "MIT"`. The two disagree; treat it as Apache-2.0 and keep the notice.
- Electron 36, React 19, Tailwind, better-sqlite3, plus a Python sidecar running FunASR. Docs and prompts are in Chinese.
- Code paths exist for macOS, Windows and Linux. About 10k lines of JavaScript and 500 of Python.

## Pipeline
`src/helpers/hotkeyManager.js` → renderer `src/hooks/useRecording.js` → temporary WAV file → `src/helpers/funasrManager.js` → `funasr_server.py` (JSON over stdin/stdout) → `process-text` handler in `src/helpers/ipcHandlers.js` → `src/helpers/clipboard.js` → `src/helpers/database.js`.

## Hotkey capture
Electron `globalShortcut` only. F2 pressed twice within 500 ms toggles recording (`hotkeyManager.js`); `CommandOrControl+Shift+Space` is also registered (`ipcHandlers.js`). `globalShortcut` gives no key-up, so there is no push-to-talk hold, and no modifier-only keys.

## Audio capture and VAD
`getUserMedia` at 16 kHz into `MediaRecorder` (webm/opus), then decoded and re-encoded to WAV in the renderer (`useRecording.js`). VAD is FunASR's FSMN-VAD, run on the finished file; nothing trims or stops during capture.

## Speech-to-text engines and model management
Local only: Paraformer-large (Chinese), FSMN-VAD and CT-Transformer punctuation, loaded in `funasr_server.py:108-159`. Models download from ModelScope into `~/.cache/modelscope` (`download_models.py`), with progress relayed over IPC (`funasrManager.js`, `src/hooks/useModelStatus.js`). Builds embed a Python runtime from python-build-standalone plus torch (`scripts/prepare-embedded-python.js`), so installers are very large. Batch transcription; the README's "real-time recognition" is claimed, not found. No cloud STT.

## Text insertion
Clipboard paste (`src/helpers/clipboard.js`): text is written to the clipboard, then a paste keystroke is sent by a subprocess.
- macOS: `osascript` telling System Events to press ⌘V.
- Windows: PowerShell `System.Windows.Forms.SendKeys ^v`.
- Linux: `xdotool key ctrl+v` (X11 only).

The previous clipboard text is put back on a timer. Text only; no check that the paste landed or that the clipboard is still ours.

## AI cleanup / formatting
Yes. Any OpenAI-compatible `/chat/completions` endpoint; presets for OpenAI and Alibaba Qwen (`src/settings.jsx`). No local LLM. Prompts live in `src/helpers/ipcHandlers.js` (line 927 onward) and are duplicated in `src/hooks/useTextProcessing.js`. The whole prompt is one user message at temperature 0.3; text over 150 characters switches to a paragraphing prompt. Main prompt, translated:
> "You are a professional assistant for optimising speech-transcribed text … perform fine, minimal polishing … while preserving 100% of the speaker's original intent, personal style and spoken habits."
> "Minimal modification: only handle clear, non-content speech errors."
> "Integrate self-corrections: 'The meeting is on Wednesday, uh, no, Thursday' → 'The meeting is on Thursday'."
> "No style conversion: never replace colloquial expressions with more formal ones."
> "Conservative when ambiguous: when unsure whether to change a word or sentence, keep it as it is."

## Context awareness
Claimed in the README (adapting output to the current app through custom instructions); not found. There is no active-window detection and no custom-prompt setting.

## Dictionary, snippets, modes, command mode
Not found. FunASR's `hotword` option is hard-coded empty (`funasr_server.py:270`). History is kept in SQLite with raw and processed text (`src/helpers/database.js`, `src/history.jsx`).

## Product plumbing
- Permission cards for microphone and Accessibility (`src/hooks/usePermissions.js`).
- `electron-updater` is a dependency but never imported: no auto-update.
- No telemetry, account or licence code.
- The LLM API key is stored in the SQLite settings table.
- electron-builder config with macOS notarization (`package.json`); no CI or release workflow.

## Quality signals
No test suite (three ad-hoc scripts at the root), no CI, a 1,250-line `ipcHandlers.js`, duplicated prompts, and a README with placeholder images. Unmaintained.

## Worth borrowing
Apache-2.0: a closed-source product may copy this code with attribution and the licence notice.
1. Chinese cleanup prompts with explicit do and don't lists: `src/helpers/ipcHandlers.js`.
2. Short versus long prompt switch by length: `src/hooks/useTextProcessing.js`.
3. FunASR sidecar protocol, if Chinese accuracy matters: `funasr_server.py`, `src/helpers/funasrManager.js`.
4. Embedded Python packaging, mainly as a warning about size: `scripts/prepare-embedded-python.js`.

## Gaps vs Wispr Flow
No hold-to-talk, context awareness, dictionary, snippets, command mode, streaming, auto-update or mobile; Chinese-centric; fragile paste.

## Scores
- Feature parity with Wispr Flow: 3 — toggle dictation, local STT, LLM cleanup and history only.
- Code quality as a reference: 3 — untested, duplicated, large handlers.
- Maturity: 2 — v1.0.0, stale for a year, no updater or CI.
- Reuse-friendliness for a closed-source paid product: 6 — permissive, but little worth lifting beyond the prompts.
