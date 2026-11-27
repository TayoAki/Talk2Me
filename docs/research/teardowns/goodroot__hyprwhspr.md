# goodroot/hyprwhspr

## Snapshot
- Commit `373dc37` (2026-11-25).
- License: MIT (`LICENSE`, standard text, nothing unusual).
- Stack: Python 3.11–3.15 daemon run as a systemd user service; sounddevice/PortAudio, python-evdev, pulsectl, pyudev; STT backends as optional requirement sets (`requirements-*.txt`); GTK4/Cairo overlay (`lib/mic_osd/`).
- Platforms in code: Linux only (Wayland and X11). No macOS or Windows code.
- Size: ~44k lines of Python; 158 test files.

## Pipeline
`lib/main.py` daemon → shortcut and mode logic (`lib/src/app/shortcuts.py`) → capture (`lib/src/audio_capture.py`) → `WhisperManager` and a backend (`lib/src/whisper_manager.py`, `lib/src/backends/`) → rule-based text pass (`lib/src/text_processing.py`, `hallucination.py`, `filler_filter.py`) → optional user shell hook → clipboard paste (`lib/src/text_injector.py`). External control over a FIFO and a socket (`lib/src/recording_control_server.py`) behind `hyprwhspr record start|stop|toggle|cancel` (`lib/src/cli/record.py`).

## Hotkey capture
- python-evdev on `/dev/input` (`lib/src/global_shortcuts.py`); needs the `input` group. Hotplug through pyudev (`keyboard_monitor.py`).
- Optional exclusive grab (`grab_keys`, default off): grabs keyboards and re-emits everything else through a uinput virtual keyboard, so the shortcut is swallowed.
- Layout-aware: compiles the XKB keymap so "SUPER+D" hits the right physical key on Colemak or Dvorak.
- Modes (`docs/usage/RECORDING_MODES.md`, implemented in `app/shortcuts.py`): toggle (default), push-to-talk with an optional "hold N seconds to latch hands-free", `auto` (tap under 400 ms toggles, a longer hold is push-to-talk), continuous (each pause pastes), long-form (pause/resume/submit).
- Alternative without keyboard access: setup writes a binding into niri, Sway, GNOME, KDE or XFCE config (`lib/src/cli/bindings.py`).
- XDG GlobalShortcuts portal: not found.

## Audio capture and VAD
- PortAudio stream with Pulse/PipeWire source resolution, device hot-swap, suspend/resume recovery and a callback-stall watchdog (`lib/src/audio_capture.py`, `app/recovery.py`, `suspend_monitor.py`); soxr resampling.
- No general VAD. Silence detection is RMS against an auto-calibrated noise floor, used for continuous mode and auto-stop (`lib/src/app/silence.py`). whisper.cpp's own VAD model is optional (`backends/pywhispercpp_backend.py`).
- Whisper hallucinations ("thanks for watching") are dropped by a marker list (`lib/src/hallucination.py`).
- Ducks or pauses other audio while recording (`audio_ducker.py`, `media_pauser.py`).

## Speech-to-text engines and model management
- Local (`lib/src/backends/__init__.py`): pywhispercpp (whisper.cpp, CPU/CUDA/Vulkan), faster-whisper, onnx-asr (Parakeet), parakeet-cpp, Cohere Transcribe, Qwen3-ASR.
- Cloud: `rest-api` and `realtime-ws` backends driven by a provider table (`lib/src/provider_registry.py`: OpenAI, AssemblyAI, Groq, Regolo, Cohere, Google, ElevenLabs, Deepgram).
- Models come from Hugging Face; prebuilt GPU wheels from the project's own GitHub release (`lib/src/backend_installer.py`). `hyprwhspr model download|list|unload|reload`; optional idle unload (`model_idle_unload_minutes`) frees GPU memory.
- API keys in a 0600 JSON file (`lib/src/credential_manager.py`).
- Streaming: realtime backends show partials in the overlay (`lib/mic_osd/transcript_preview.py`); live typing is allowed only for append-only models so typed words are never revised (`lib/src/live_typing.py`).

## Text insertion
- Default is clipboard paste: `wl-copy`, then a paste chord sent by Hyprland's `sendshortcut`, wtype, ydotool or xdotool, depending on the session (`lib/src/text_injector.py`).
- Chord is auto-detected: Ctrl+Shift+V for terminals, Ctrl+V otherwise; per-app overrides in `applications` (custom chord, or disable injection).
- Optional direct typing (`inject_mode`: wtype or `ydotool type`); on GNOME it temporarily forces a Latin layout.
- Clipboard is restored after a delay, MIME type preserved, and skipped if the user copied something else meanwhile; optional clipboard clearing.
- Other guards: stuck-modifier clearing, refusing delivery when Sway focus changed (`sway_focus.py`), auto-submit Enter, `record paste-last` recovery.

## AI cleanup / formatting
No LLM cleanup step found. The only extension point is `post_transcription_hook`, a user shell command (stdin in, stdout replaces, exit 77 swallows the dictation; `text_injector.py`). There is no cleanup prompt. The nearest prompts are:
- ASR bias prompt (`lib/src/config_manager.py`): "Transcribe with proper capitalization, including sentence beginnings, proper nouns, titles, and standard English capitalization rules."
- `realtime_mode: "converse"` (voice-to-AI, the model's reply is typed; `lib/src/realtime_client.py`): "You are a helpful assistant. Respond to the user based on what they say."

## Context awareness
Active window class is read through Sway IPC, `niri msg`, `hyprctl` or xdotool/xprop, and used only to pick the paste chord and apply `applications` rules. No formatting changes per app, no selected text, no screen reading.

## Dictionary, snippets, modes, command mode
- `word_overrides` with word-boundary and CJK handling; filler-word filter; spoken symbol commands in English and French (`lib/src/text_processing.py`).
- Per-language Whisper prompts (`whisper_prompt_<lang>`) act as vocabulary hints.
- Snippets only via word overrides. Command mode: not found. History: not found; only the last dictation is kept in memory. Long-form mode saves segments (`longform_controller.py`).

## Product plumbing
- Install: AUR, or `curl | bash` (`scripts/install.sh`), then an interactive `hyprwhspr setup` that picks a backend and GPU wheels and wires status-bar integrations (`lib/src/cli/setup.py`). Nix flake.
- Update: manual `hyprwhspr update`. It is transactional: immutable versioned payloads, SHA-256 checks, a write-ahead journal, an atomic pointer swap and repair (`lib/src/managed_install.py`). No background update check found.
- Config is JSON validated against `share/config.schema.json`.
- Telemetry, license keys, accounts: none found.

## Quality signals
About 2,250 unittest cases; CI runs them on Python 3.11 and 3.15 (`.github/workflows/tests.yml`); good docs. Debt: very large modules (`backend_installer.py` 3,383 lines, `text_injector.py` 2,243, `audio_capture.py` 1,953), try/except double-import boilerplate in every file, a flat config namespace with 119 keys (`share/config.schema.json`).

## Worth borrowing
MIT: a closed-source commercial product may copy the code with attribution (in practice we would port the logic).
1. Recording-mode state machine, including tap-vs-hold `auto` and the push-to-talk latch: `lib/src/app/shortcuts.py`, `lib/src/app/silence.py`.
2. Paste-injection hardening: `lib/src/text_injector.py`, `lib/src/sway_focus.py`.
3. Microphone resilience (hot-swap, suspend, stalls): `lib/src/audio_capture.py`, `lib/src/app/recovery.py`.
4. Realtime provider table and append-only live typing: `lib/src/provider_registry.py`, `realtime_protocols.py`, `live_typing.py`.
5. Transactional updater: `lib/src/managed_install.py`.

## Gaps vs Wispr Flow
No AI cleanup, no context-aware formatting, no command mode, no history, no snippets, no settings GUI, Linux only.

## Scores
- Feature parity with Wispr Flow: 4 — strong capture modes and engines, but none of the AI layer, history or other platforms.
- Code quality as a reference: 6 — well tested and readable, but oversized modules and Python-specific packaging complexity.
- Maturity: 7 — actively maintained, packaged releases, careful updater; single platform.
- Reuse-friendliness for a closed-source paid product: 7 — MIT, but Linux-only Python that must be ported.
