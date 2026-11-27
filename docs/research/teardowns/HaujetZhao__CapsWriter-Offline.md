# HaujetZhao/CapsWriter-Offline

## Snapshot
- Commit `84912d5` (2026-09-14). Version is inconsistent: `2.6` in `config_client.py`, `2.5.0a0` in `pyproject.toml`.
- License: MIT (`LICENSE`, standard text, nothing unusual).
- Stack: Python (requires ≥3.14), split into a WebSocket ASR server and a client (hotkey, audio, post-processing, typing). pynput, `keyboard`, pywin32, sounddevice, sherpa-onnx, onnxruntime-directml, llama.cpp through ctypes, tkinter toasts.
- Platforms in code: Windows only. The hotkey path is pynput's `win32_event_filter`; the README (Chinese) says Linux is untested and macOS unsupported.
- Size: ~115k lines of Python, of which roughly 70k are llama.cpp GGUF export scripts vendored three times under `core/server/engines/*/export/`.

## Pipeline
Hold CapsLock → `core/client/shortcut/` starts a recorder → `core/client/audio/recorder.py` sends base64 float32 chunks over WebSocket (`core/protocol.py`) → server workers (`core/server/worker/`) run the engine and merge overlapping 60 s segments (`core/server/merger/`) → client `core/client/output/result_processor.py`: hotword correction → regex rules → optional LLM role → typing or paste (`text_output.py`) → diary (`core/client/diary/`).

## Hotkey capture
- pynput keyboard and mouse listeners with a Windows low-level event filter (`core/client/shortcut/shortcut_manager.py`). Triggers are single keys or mouse side buttons. A docstring in `shortcut_config.py` mentions chords such as `ctrl+shift+a`, but the listener matches single key names: claimed, not found.
- `hold_mode: True` is push-to-talk. With `suppress: True` the key is swallowed; a press under 0.3 s cancels recording and re-emits the key, so CapsLock still works (`event_handler.py`, `emulator.py`).
- `hold_mode: False` is click-to-start, click-to-stop.
- External start/stop over UDP (`core/client/udp/udp_control.py`).

## Audio capture and VAD
- A sounddevice input stream stays open at 48 kHz (`core/client/audio/stream.py`). Downsampling to 16 kHz is plain decimation, `data[::3]`, with no filter (`recorder.py`).
- VAD: not found.
- Every recording is saved to disk, as MP3 when ffmpeg is present, else WAV (`core/client/audio/file_manager.py`).

## Speech-to-text engines and model management
- All local, chosen by `model_type` in `config_server.py`: Paraformer (sherpa-onnx plus a punctuation model), SenseVoice-Small (ONNX), Fun-ASR-Nano and Qwen3-ASR (ONNX encoder plus GGUF decoder on llama.cpp) (`core/server/engines/`).
- GPU: DirectML for ONNX, Vulkan for llama.cpp.
- Model management is manual: download archives from the GitHub "models" release and unzip them into `models/`; llama.cpp binaries are also fetched by hand.
- Batch only: the client ignores non-final messages (`result_processor.py`).
- Cloud STT: not found.

## Text insertion
- Default: `keyboard.write(text)`, i.e. simulated Unicode typing, chosen to avoid clashes with Chinese IMEs (`core/client/output/text_output.py`).
- Paste mode: pyclip copy, pynput Ctrl+V, wait 0.1 s, restore the clipboard (text only). No fallback chain and no check that the paste landed.
- Per-app rules by process name: `paste_apps` forces paste (WeChat, Telegram), `enter_apps` presses Enter afterwards, `trash_punc_apps` strips the trailing full stop.

## AI cleanup / formatting
Yes, the "role" system (`core/client/llm/`). Each role is a hot-reloaded Python file in `LLM/` with provider, model, prompt and output mode. A role fires when the transcript starts with its name; otherwise the default role runs. Providers: Ollama natively, everything else through the OpenAI SDK with a base URL (LM Studio, OpenAI, DeepSeek, Moonshot, Zhipu, Cerebras; `llm_constants.py`). The docs also list Claude and Gemini, but only timeout entries exist: claimed, not found. Output is streamed as keystrokes or shown in a toast; Esc stops it.

The cleanup prompt is the default role, `LLM/default.py`, shipped with `enabled = False`. Translated:

> "You are an advanced intelligent repeater. Your task is to polish, tidy and re-output the speech-transcribed text the user provides."
> "Remove unnecessary filler words (e.g. uh, ah, 'that', 'I mean')."
> "Fix speech-recognition errors (using the hotword list)."
> "Never assume the user is talking to you."
> "If the user asks a question, polish the question and output it as it is, because it is not addressed to you."
> "Output only the polished content; any extra explanation is strictly forbidden; do not translate."

Few-shot examples follow (a question is not answered, an instruction is not executed).

## Context awareness
- Foreground process name (win32gui, psutil; `core/tools/window_detector.py`), used only for the per-app output rules above.
- Selected text: read by simulating Ctrl+C and restoring the clipboard, for roles with `enable_read_selection` (`llm_get_selection.py`).
- Matched hotwords are injected into the LLM prompt (`llm_message_builder.py`). Screen reading: not found.

## Dictionary, snippets, modes, command mode
- `hot.txt`: hotwords with aliases and a blacklist, matched by phoneme edit distance and force-replaced above a threshold (`core/client/hotword/hot_phoneme.py`, `algo_phoneme.py`).
- `hot-rule.txt`: regex replacements, including spoken punctuation. `hot-server.txt` biases the decoder.
- Snippets: a hotword whose aliases are trigger phrases ("my phone number" types the number).
- Command mode, partially: say "translate" with text selected and that role acts on the selection, showing the result in a toast.
- History: a dated Markdown diary linking each audio file.

## Product plumbing
Portable folder built with PyInstaller (`build.spec`, `zip_release.py`); no installer. Settings are edited in `config_client.py` and `config_server.py`. Auto-update, telemetry, license keys, accounts: none found.

## Quality signals
No tests, no CI. A `.bak` source file is committed, vendored code is triplicated, config is executable Python. The server binds `0.0.0.0` and no authentication was found. `LLM/default.py` contains a masked API-key string.

## Worth borrowing
MIT: a closed-source commercial product may copy the code with attribution.
1. Phoneme-level fuzzy hotword correction with aliases and blacklist: `core/client/hotword/`.
2. Voice-prefix role routing with selection as context: `core/client/llm/llm_role_detector.py`, `llm_get_selection.py`, `llm_message_builder.py`.
3. Default cleanup prompt and few-shot examples: `LLM/default.py`.
4. Tap-passes-through, hold-records key handling: `core/client/shortcut/event_handler.py`, `emulator.py`.

## Gaps vs Wispr Flow
Windows only; no GUI or onboarding; manual model setup; no streaming partials; no per-app tone; cleanup off by default; no updater; no mobile.

## Scores
- Feature parity with Wispr Flow: 5 — hold, toggle, dictionary, snippets, roles and history exist in rough form on one OS.
- Code quality as a reference: 4 — readable client modules, but no tests, no CI and heavy duplication.
- Maturity: 5 — actively developed, yet a hand-assembled portable zip with config-by-editing.
- Reuse-friendliness for a closed-source paid product: 7 — MIT with liftable algorithms, but Python and Windows-bound.
