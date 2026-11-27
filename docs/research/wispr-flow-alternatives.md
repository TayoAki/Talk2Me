# Open-source Wispr Flow alternatives: survey, ratings, and what to borrow

Research date: 27 November 2026. Ratings refer to the commit recorded for each project in
[`references/manifest.tsv`](../../references/manifest.tsv). To get the code locally, run
`scripts/fetch-references.sh` (see [`references/README.md`](../../references/README.md)).

## Bottom line

- The sweep found **2,232 GitHub repositories** that look like open-source voice dictation apps. Only
  146 have 100 or more stars and 1,474 have fewer than 5. The field is wide and shallow.
- **228 projects are rated and downloaded** (every one with 50+ stars, plus curated picks).
  **27 were read at source level** and each has a teardown note in [`teardowns/`](teardowns/).
- **Best code to build on (permissive licenses, copying allowed):**
  [Handy](teardowns/cjpais__Handy.md) for the cross-platform core,
  [Amical](teardowns/amicalhq__amical.md) for architecture and context-aware formatting,
  [OpenWhispr](teardowns/OpenWhispr__openwhispr.md) for the widest feature set,
  [FreeFlow](teardowns/zachlatta__freeflow.md) and [Blurt](teardowns/AssemblyAI__blurt.md) for the AI layer on macOS,
  [hex](teardowns/anomalyco__hex.md) for Linux/Wayland handling.
- **Best products that we may only study (GPL/AGPL):**
  [TypeWhisper](teardowns/TypeWhisper__typewhisper-mac.md) (Mac and [Windows](teardowns/TypeWhisper__typewhisper-win.md)),
  [VoiceInk](teardowns/Beingpax__VoiceInk.md), [OpenLess](teardowns/Open-Less__openless.md),
  [FluidVoice](teardowns/altic-dev__FluidVoice.md), [VoiceTypr](teardowns/ideaplexa__voicetypr.md),
  [Voquill](teardowns/voquill__voquill.md).
- **Nobody with a permissive license has all of Wispr Flow's AI layer.** Automatic per-app formatting,
  voice editing of selected text, snippets, and offline AI cleanup are each missing or partial in most projects.
  That is where a paid product can still be better than the free ones.
- **A $10 lifetime price only works with on-device speech recognition.** Every project that hosts inference
  meters it or charges a subscription. See [What this means for a $10 lifetime product](#what-this-means-for-a-10-lifetime-product).

## How the survey was done

1. **Search sweep.** 55 GitHub repository searches (phrases such as "wispr flow alternative",
   "superwhisper alternative", "voice dictation", "push to talk dictation", "语音输入", topic searches, and
   per-platform variants) returned 3,265 unique repositories.
2. **Cross-check.** The curated directory in
   [primaprashant/awesome-voice-typing](https://github.com/primaprashant/awesome-voice-typing) was merged in, which
   added well-known projects whose descriptions never mention Wispr Flow (Handy, nerd-dictation, Whispering).
3. **Relevance filter.** A keyword classifier kept 2,232 repositories that describe themselves as
   dictation, voice typing, or voice input tools. Everything with 40 or more stars was then reviewed by hand, and
   lists, engines, meeting-only recorders, subtitle tools, hardware remotes and unrelated matches were removed.
4. **Download.** Every relevant project with 50+ stars, plus the curated directory, was shallow-cloned:
   27 in Tier A, 132 in Tier B, 69 in Tier C.
5. **Facts.** A script read each clone for license file, languages and size, framework, speech engines referenced
   in code, text-insertion method, tests, CI, and features named in the README.
6. **Teardowns.** The 27 Tier A projects were read at source level against a fixed template (pipeline,
   hotkeys, audio, engines, insertion, AI cleanup, context, dictionary, product plumbing, quality). README claims
   were checked against code, and features that could not be found are marked "claimed, not found".

Limits you should know about:

- "Every single one" is not literally achievable. GitHub search returns at most 1,000 results per query and
  only matches name, description and topics, so a dictation app with an unrelated name and no description is
  invisible. Projects hosted only on GitLab, Codeberg or SourceHut are not covered.
- Below 40 stars the list is machine-classified and contains some noise.
- Nothing was built or run. Ratings come from reading code and documentation, not from using the apps.
- Star counts and "last push" dates are as of the research date.

## How the ratings work

Each project gets four scores from 1 to 10 and a weighted overall:

| Score | Weight | 10 means |
| --- | ---: | --- |
| **Parity** with Wispr Flow | 30% | Hold-to-talk, hands-free, AI cleanup, context-aware formatting, dictionary, snippets, voice editing of selected text and history, on every platform |
| **Code** quality as a reference | 20% | Clean, modular, well tested, easy to learn from |
| **Maturity** | 25% | Production-grade, actively maintained, signed releases, auto-update |
| **Reuse** in a closed-source paid product | 25% | Permissive license and modular enough to lift pieces. GPL and AGPL are capped at 3 |

The overall number answers "how useful is this to us as a reference for a product we will sell", so a
brilliant GPL app scores below a decent MIT one. Read Parity and Maturity on their own to see which products
are simply the best.

- **Tier A** scores were set after reading the source.
- **Tier B and C** scores are **estimates** computed from repo facts (stars, last push, tests, CI, size, README
  features, license), then calibrated against the Tier A projects, where both the estimate and the verified
  score are known. On those projects the estimate lands within 0.8 points of the verified overall on average and
  within about 2 points in the worst case. Estimates are rounded to the nearest half point and shown with a `~`.

License key: ✅ permissive (copying allowed with attribution) · 🟡 weak copyleft · ⚠️ GPL/AGPL (ideas only) · ⛔ no license or custom terms (no rights granted).

## Tier A: desktop apps, read at source level

| Overall | Project | ★ | License | Stack | Parity | Code | Maturity | Reuse | Verdict |
| ---: | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| **8.0** | [amicalhq/amical](https://github.com/amicalhq/amical) ([teardown](teardowns/amicalhq__amical.md)) | 1.7k | ✅ MIT | Electron + Swift/C# helpers · macOS, Windows | 7 | 8 | 8 | 9 | Best structural template: cleanly layered, well tested, native key and accessibility helpers, and a formatter prompt that uses app type plus the text around the cursor. |
| **7.9** | [OpenWhispr/openwhispr](https://github.com/OpenWhispr/openwhispr) ([teardown](teardowns/OpenWhispr__openwhispr.md)) | 12.3k | ✅ MIT | Electron + small Swift/C helpers · macOS, Windows, Linux, iOS keyboard | 9 | 5 | 9 | 8 | Most complete permissively licensed Flow clone (cleanup, snippets, command mode, auto-learned dictionary). About 980k lines, so lift the small native helpers, not the core. |
| **7.9** | [AssemblyAI/blurt](https://github.com/AssemblyAI/blurt) ([teardown](teardowns/AssemblyAI__blurt.md)) | 86 | ✅ MIT | Swift · macOS (iOS in progress) | 7 | 9 | 8 | 8 | Best-engineered codebase reviewed: lone-modifier hotkey gate, careful paste path, snippets, selection rewrite, a prompt eval harness. Tied to AssemblyAI's cloud API; no offline path. |
| **7.6** | [cjpais/Handy](https://github.com/cjpais/Handy) ([teardown](teardowns/cjpais__Handy.md)) | 40.5k | ✅ MIT | Tauri (Rust + React) · macOS, Windows, Linux | 5 | 8 | 9 | 9 | Cleanest cross-platform dictation core (hotkey state machine, crash-isolated inference, paste) with signed releases. Stops at transcribe-and-paste: no context, snippets or command mode. |
| **7.2** | [peteonrails/voxtype](https://github.com/peteonrails/voxtype) ([teardown](teardowns/peteonrails__voxtype.md)) | 1.8k | ✅ MIT | Rust daemon · Linux (macOS unfinished) | 6 | 7 | 8 | 8 | Best-engineered Linux tool: output fallback chain, streaming with rewind, opt-in LLM cleanup, dictionary, history. No Windows. |
| **7.1** | [anomalyco/hex](https://github.com/anomalyco/hex) ([teardown](teardowns/anomalyco__hex.md)) | 8.9k | ✅ MIT | Rust, one crate with its own UI toolkit · macOS, Windows, Linux (separate iOS and Android apps) | 7 | 6 | 9 | 6 | Production-grade local dictation on three desktops including Wayland portals. A roughly 500k-line monolith on an in-house UI toolkit, so port ideas instead of lifting code. |
| **7.1** | [tover0314-w/opentypeless](https://github.com/tover0314-w/opentypeless) ([teardown](teardowns/tover0314-w__opentypeless.md)) | 705 | ✅ MIT | Tauri (Rust + React) · macOS, Windows, Linux | 7 | 6 | 7 | 8 | Closest cross-platform match to Flow's feature list: app-category-aware prompts, selection editing, many providers. No bundled local speech model; logic sits in a few 2–4k-line files. |
| **6.8** | [TypeWhisper/typewhisper-mac](https://github.com/TypeWhisper/typewhisper-mac) ([teardown](teardowns/TypeWhisper__typewhisper-mac.md)) | 1.9k | ⚠️ GPL-3.0 or paid commercial | Swift · macOS 14+ | 8 | 7 | 9 | 3 | Widest feature set and the most production-grade release engineering (CI-signed, Sparkle channels, App Store build, plugin SDK). Premium modules are closed. |
| **6.8** | [Muesli-HQ/muesli](https://github.com/Muesli-HQ/muesli) ([teardown](teardowns/Muesli-HQ__muesli.md)) | 1.7k | ✅ MIT | Swift · macOS (Apple silicon) | 7 | 5 | 7 | 8 | Meetings-first app whose dictation parts (paste transaction, hotkey state machine, cleanup prompt with output guard) are self-contained. Orchestration sits in one 15k-line controller. |
| **6.5** | [Beingpax/VoiceInk](https://github.com/Beingpax/VoiceInk) ([teardown](teardowns/Beingpax__VoiceInk.md)) | 7.2k | ⚠️ GPL-3.0 | Swift · macOS 15+ | 8 | 7 | 8 | 3 | Closest open analogue to a paid one-time-purchase dictation app, and very readable: per-app modes, context-tagged cleanup prompt, Polar license keys. Almost no tests. |
| **6.5** | [zachlatta/freeflow](https://github.com/zachlatta/freeflow) ([teardown](teardowns/zachlatta__freeflow.md)) | 3.2k | ✅ MIT | Swift, no dependencies · macOS | 6 | 6 | 6 | 8 | Closest match to Flow's AI layer in about 20k lines: cleanup, screenshot context, vocabulary, voice macros, edit mode. Cloud only (bring your own Groq or OpenAI key). |
| **6.3** | [TypeWhisper/typewhisper-win](https://github.com/TypeWhisper/typewhisper-win) ([teardown](teardowns/TypeWhisper__typewhisper-win.md)) | 250 | ⚠️ GPL-3.0 or paid commercial | C# / WinUI · Windows | 8 | 7 | 8 | 2 | Strongest native Windows reference by far: hotkey state machine, WASAPI pre-roll, clipboard transaction, UI Automation, MSIX/MSI packaging. Study it, do not copy it. |
| **6.1** | [ideaplexa/voicetypr](https://github.com/ideaplexa/voicetypr) ([teardown](teardowns/ideaplexa__voicetypr.md)) | 748 | ⚠️ AGPL-3.0 | Tauri (Rust + React) · macOS, Windows | 7 | 6 | 8 | 3 | Shipping paid product: app-aware presets, dictionary, snippets, live partials, its own license server, PostHog analytics. Good prompt-layering reference. |
| **6.0** | [voquill/voquill](https://github.com/voquill/voquill) ([teardown](teardowns/voquill__voquill.md)) | 1.0k | ⚠️ AGPL-3.0, enterprise part proprietary | Tauri (Rust + React) + Flutter mobile · macOS, Windows, Linux, iOS | 7 | 7 | 8 | 2 | Solid cross-platform product with per-app tones and a mobile app. The consumer backend is not in the repo and the enterprise directory is proprietary. |
| **6.0** | [FrigadeHQ/yap](https://github.com/FrigadeHQ/yap) ([teardown](teardowns/FrigadeHQ__yap.md)) | 482 | ✅ MIT | Swift · macOS 26+ | 3 | 8 | 5 | 9 | Tiny, readable, fully on-device app on Apple's speech framework. Narrow features (toggle only) but its paste and audio-engine fixes lift out cleanly. |
| **5.9** | [Open-Less/openless](https://github.com/Open-Less/openless) ([teardown](teardowns/Open-Less__openless.md)) | 4.2k | ⚠️ AGPL-3.0 | Tauri (Rust + React) + native input methods · six platforms | 9 | 5 | 7 | 2 | Most feature-complete project reviewed: app-aware styles, cursor context, voice editing of a selection, input-method insertion. Enormous, Chinese-first, beta. |
| **5.9** | [goodroot/hyprwhspr](https://github.com/goodroot/hyprwhspr) ([teardown](teardowns/goodroot__hyprwhspr.md)) | 1.3k | ✅ MIT | Python daemon · Linux | 4 | 6 | 7 | 7 | Well-tested Linux daemon with excellent recording modes and many engines, but no LLM cleanup, history or command mode. |
| **5.8** | [altic-dev/FluidVoice](https://github.com/altic-dev/FluidVoice) ([teardown](teardowns/altic-dev__FluidVoice.md)) | 13.3k | ⚠️ GPL-3.0 | Swift · macOS 15+ | 7 | 6 | 8 | 2 | Polished app with the most careful paste and audio-capture engineering. GPL, its local cleanup model runtime is closed, and analytics are on by default. |
| **5.3** | [HaujetZhao/CapsWriter-Offline](https://github.com/HaujetZhao/CapsWriter-Offline) ([teardown](teardowns/HaujetZhao__CapsWriter-Offline.md)) | 7.2k | ✅ MIT | Python client/server · Windows | 5 | 4 | 5 | 7 | Offline Windows tool with strong ideas (phoneme-fuzzy hotwords, voice-triggered LLM roles, selection as context) but no tests, no CI and heavy duplication. |
| **4.9** | [Starmel/OpenSuperWhisper](https://github.com/Starmel/OpenSuperWhisper) ([teardown](teardowns/Starmel__OpenSuperWhisper.md)) | 3.2k | ✅ MIT | Swift · macOS (Apple silicon) | 3 | 5 | 5 | 7 | Plain local dictation (whisper.cpp and Parakeet) with good history and microphone handling but no AI layer. Useful for a few macOS utilities such as layout-aware paste. |
| **3.9** | [kstonekuan/tambourine-voice](https://github.com/kstonekuan/tambourine-voice) ([teardown](teardowns/kstonekuan__tambourine-voice.md)) | 395 | ⚠️ AGPL-3.0 | Tauri client + Python server · macOS, Windows | 4 | 7 | 3 | 2 | Hobby-scale client plus a separately run Python server. Several README features are not in the code; useful only for prompt and context-sanitizing ideas. |
| **3.5** | [yan5xu/ququ](https://github.com/yan5xu/ququ) ([teardown](teardowns/yan5xu__ququ.md)) | 2.3k | ✅ Apache-2.0 | Electron + Python FunASR · macOS, Windows, Linux | 3 | 3 | 2 | 6 | Chinese-first prototype, untested, last commit October 2025, several README claims not in code. The Chinese cleanup prompts are the only asset. |
| **3.2** | [EpicenterHQ/epicenter](https://github.com/EpicenterHQ/epicenter) ([teardown](teardowns/EpicenterHQ__epicenter.md)) | 4.8k | ⚠️ AGPL-3.0 | Tauri (Rust + Svelte) · macOS, Windows, Linux | 2 | 7 | 3 | 2 | No longer a dictation app: Whispering was rewritten into a record-then-transcribe voice-notes tool with no cursor insertion, and the repo moved from MIT to AGPL in 2026. |

### Feature matrix (verified in code)

✅ implemented · ◐ partial or with a caveat (see the teardown) · – not found

| Project | Hold to talk | Hands-free | Local speech | Cloud speech | AI cleanup | Context-aware | Dictionary | Snippets | Voice-edit selection | History | Live partials | Mobile |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| [openless](teardowns/Open-Less__openless.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | – | ✅ | ✅ | ✅ | ✅ |
| [openwhispr](teardowns/OpenWhispr__openwhispr.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ |
| [typewhisper-mac](teardowns/TypeWhisper__typewhisper-mac.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | – |
| [typewhisper-win](teardowns/TypeWhisper__typewhisper-win.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | – |
| [VoiceInk](teardowns/Beingpax__VoiceInk.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | ✅ | – |
| [amical](teardowns/amicalhq__amical.md) | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | – | – |
| [voicetypr](teardowns/ideaplexa__voicetypr.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ✅ | – | ✅ | ✅ | – |
| [opentypeless](teardowns/tover0314-w__opentypeless.md) | ✅ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | – | ✅ | ✅ | ✅ | – |
| [freeflow](teardowns/zachlatta__freeflow.md) | ✅ | ✅ | – | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ◐ | – |
| [blurt](teardowns/AssemblyAI__blurt.md) | ✅ | ✅ | – | ✅ | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | – | ◐ |
| [FluidVoice](teardowns/altic-dev__FluidVoice.md) | ✅ | ✅ | ✅ | – | ✅ | ◐ | ✅ | ◐ | ✅ | ✅ | ✅ | – |
| [voquill](teardowns/voquill__voquill.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | ◐ | ◐ | ✅ | ◐ | ✅ |
| [hex](teardowns/anomalyco__hex.md) | ✅ | ✅ | ✅ | – | ◐ | ◐ | ✅ | ◐ | ◐ | ✅ | ✅ | ✅ |
| [muesli](teardowns/Muesli-HQ__muesli.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | – | ◐ | ✅ | ✅ | – |
| [voxtype](teardowns/peteonrails__voxtype.md) | ✅ | ✅ | ✅ | ✅ | ✅ | – | ✅ | ◐ | – | ✅ | ✅ | – |
| [CapsWriter-Offline](teardowns/HaujetZhao__CapsWriter-Offline.md) | ✅ | ✅ | ✅ | – | ✅ | ◐ | ✅ | ✅ | ◐ | ✅ | – | – |
| [Handy](teardowns/cjpais__Handy.md) | ✅ | ✅ | ✅ | – | ✅ | – | ✅ | – | – | ✅ | ◐ | – |
| [hyprwhspr](teardowns/goodroot__hyprwhspr.md) | ✅ | ✅ | ✅ | ✅ | – | – | ✅ | ◐ | – | – | ✅ | – |
| [tambourine-voice](teardowns/kstonekuan__tambourine-voice.md) | ✅ | ✅ | ◐ | ✅ | ✅ | ◐ | ◐ | – | – | ✅ | – | – |
| [yap](teardowns/FrigadeHQ__yap.md) | – | ✅ | ✅ | – | ✅ | – | ✅ | – | – | ✅ | ✅ | – |
| [OpenSuperWhisper](teardowns/Starmel__OpenSuperWhisper.md) | ✅ | ✅ | ✅ | – | – | – | – | – | – | ✅ | – | – |
| [ququ](teardowns/yan5xu__ququ.md) | – | ✅ | ✅ | – | ✅ | – | – | – | – | ✅ | – | – |
| [epicenter](teardowns/EpicenterHQ__epicenter.md) | – | ◐ | ✅ | ✅ | – | – | – | – | – | ✅ | – | – |

Notes on the columns:

- **Context-aware** means the output adapts to the active app or to text on screen. ◐ usually means "per-app
  rules the user sets up by hand" or "app name only".
- **Voice-edit selection** is Wispr Flow's Command Mode: select text, speak an instruction, the selection is rewritten.
- **Snippets** ◐ means a find-and-replace table, not spoken trigger phrases.

## Tier A: mobile keyboards, read at source level

Parity here is measured against Wispr Flow's phone keyboard.

| Overall | Project | ★ | License | Stack | Parity | Code | Maturity | Reuse | Verdict |
| ---: | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| **7.6** | [DevEmperor/DictateKeyboard](https://github.com/DevEmperor/DictateKeyboard) ([teardown](teardowns/DevEmperor__DictateKeyboard.md)) | 334 | ✅ Apache-2.0 | Kotlin, FlorisBoard fork · Android, Wear OS | 8 | 6 | 9 | 7 | Most complete mobile project: full keyboard, streaming, on-device models, dictionary, snippets, history, plus the source of its prepaid-credit backend. |
| **7.1** | [BryceWG/BiBi-Keyboard](https://github.com/BryceWG/BiBi-Keyboard) ([teardown](teardowns/BryceWG__BiBi-Keyboard.md)) | 910 | ✅ Apache-2.0 (open core) | Kotlin · Android | 7 | 6 | 8 | 7 | Mature voice keyboard with 21 speech engines, streaming and LLM polish. Dictionary and context features are in a closed Pro app, and the bundled TEN VAD has a restrictive licence. |
| **7.0** | [getdictus/dictus-ios](https://github.com/getdictus/dictus-ios) ([teardown](teardowns/getdictus__dictus-ios.md)) | 63 | ✅ MIT | Swift · iOS | 6 | 7 | 7 | 8 | The one repo that shows the full iOS keyboard-to-app microphone handoff, with every decision explained. On-device and batch only; uses a private API that risks App Review. |
| **6.1** | [DictionLabs/Diction](https://github.com/DictionLabs/Diction) ([teardown](teardowns/DictionLabs__Diction.md)) | 255 | ✅ MIT (server only) | Go gateway · iOS keyboard is closed source | 3 | 6 | 8 | 8 | Only the self-hosted server is open. Good reference for that half: streaming protocol, cleanup guard, dictionary fed to both speech model and LLM. |

| Project | On-device speech | Cloud/server speech | AI cleanup | Dictionary | Snippets | Live partials | Works in any app | History |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| [DictateKeyboard](teardowns/DevEmperor__DictateKeyboard.md) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| [BiBi-Keyboard](teardowns/BryceWG__BiBi-Keyboard.md) | ✅ | ✅ | ✅ | – | – | ✅ | ✅ | ✅ |
| [dictus-ios](teardowns/getdictus__dictus-ios.md) | ✅ | – | ◐ | ✅ | – | – | ✅ | ✅ |
| [Diction](teardowns/DictionLabs__Diction.md) | – | ✅ | ✅ | ✅ | – | ◐ | – | – |

The hard platform constraints, and who solved them:

- **iOS.** A keyboard extension cannot record the microphone and has roughly 50 MB of memory, so a container app
  must do the recording. [Dictus](teardowns/getdictus__dictus-ios.md) is the only project reviewed that shows the
  whole handoff: the keyboard pings the app with a Darwin notification, opens a URL scheme if nothing answers
  in 500 ms, and the app then stays alive through the audio background mode with a Live Activity. Returning the
  user to the host app has no public API; Dictus uses a private one, which is an App Review risk.
- **Android.** A keyboard can record directly. The hard part is inserting text when yours is not the active
  keyboard. [DictateKeyboard](teardowns/DevEmperor__DictateKeyboard.md) also registers as a voice-input method
  and a system `RecognitionService`, so other keyboards' mic keys hand off to it with no accessibility
  permission. That is the cleanest route for Play policy.

## What to study for each part of the app

Paths are relative to each project's root under `references/repos/<owner>__<repo>/`.
⚠️ marks GPL/AGPL code: read it for the idea, write your own implementation.

**Hotkeys (hold, toggle, double-tap, modifier-only keys)**

- Handy: hold-or-toggle state machine with debounce and auto-repeat handling, `src-tauri/src/transcription_coordinator.rs`; macOS Secure Input fallback, `src-tauri/src/secure_input.rs`
- FreeFlow: pure, tested shortcut reducer (hold, toggle, latch, double-tap), `Sources/ShortcutCore/`
- Blurt: tap/hold/combo gate for a lone modifier key, `Sources/BlurtEngine/Hotkey/DictationKeyGate.swift`
- opentypeless: Fn on macOS via `CGEventTap`, Right Alt on Windows via `WH_KEYBOARD_LL`, `src-tauri/src/native_hotkey.rs`
- OpenWhispr: standalone native listeners, `resources/macos-globe-listener.swift`, `resources/windows-key-listener.c`, `resources/linux-key-listener.c`; Wayland per desktop, `src/helpers/gnomeShortcut.js`, `kdeShortcut.js`, `hyprlandShortcut.js`
- Amical: shortcut matching and tap/hold state machine, `apps/desktop/src/main/managers/shortcut-manager.ts`
- hex: Wayland global shortcuts through portals, `src/linux/portal.rs`; hotkey state machine, `src/suppression/hotkey.rs`
- Muesli: hold / double-tap / toggle without an event tap, `native/MuesliNative/Sources/MuesliNativeApp/HotkeyMonitor.swift`
- ⚠️ TypeWhisper Windows: toggle/hold/hybrid with AltGr handling and lost key-up recovery, `src/TypeWhisper.WinUI/HybridHotkeyState.cs`
- ⚠️ VoiceTypr: platform-free trigger matcher, `src-tauri/crates/keytrigger/src/matcher.rs`

**Audio capture and voice activity detection**

- Handy: Silero VAD with pre-roll and hangover smoothing, `src-tauri/src/audio_toolkit/vad/`; chunking of long recordings, `src-tauri/src/audio_toolkit/chunking.rs`
- hex: capture timings (450 ms pre-roll, 200–600 ms release tail), `src/dictation/release_tail.rs`
- hyprwhspr: recording modes with auto-calibrated silence, `lib/src/app/shortcuts.py`, `lib/src/app/silence.py`
- Yap: crash-proof `AVAudioEngine` handling, `Sources/Services/AudioCaptureService.swift`
- ⚠️ FluidVoice: realtime-safe Core Audio capture through a C ring buffer, `Sources/Fluid/Services/DirectCoreAudioInput.swift`
- ⚠️ TypeWhisper Windows: WASAPI microphone pre-roll, `src/TypeWhisper.WinUI/Platform/AudioRecordingService.Preroll.cs`

**Speech engines and model management**

- Handy: inference in a child process with crash recovery and GPU-to-CPU fallback, `src-tauri/src/engine_supervisor/`; model download with SHA-256 verification, `src-tauri/src/managers/model/download.rs`
- OpenSuperWhisper: one engine protocol with Whisper and Parakeet behind it, `OpenSuperWhisper/Engines/`
- voxtype: streaming trait, sliding window over batch engines, commit-only typing with rewind, `src/transcribe/streaming.rs`, `src/transcribe/sliding_window.rs`, `src/output/streaming.rs`
- ⚠️ TypeWhisper: plugin protocols for speech, LLM and post-processors, `TypeWhisperPluginSDK/Sources/TypeWhisperPluginSDK/TypeWhisperPlugin.swift`
- ⚠️ VoiceTypr: one dictionary compiled into each provider's biasing format, `src-tauri/src/writing/vocabulary.rs`

**Text insertion (the part that breaks most often)**

- Handy: clipboard restore that waits for the OS to report the paste was read, `src-tauri/src/paste_tx/`; Linux tool matrix (wtype, dotool, ydotool, xdotool, kwtype), `src-tauri/src/clipboard.rs`
- voxtype: output fallback chain, modifier guard, clipboard save/restore rules, `src/output/`
- FreeFlow: Accessibility insertion with verification and paste fallback, `Sources/AppTextInsertionCore.swift`, `Sources/AppTextInsertionTarget.swift`
- Muesli: presses the target app's Paste menu item through Accessibility, `native/MuesliNative/Sources/MuesliNativeApp/PasteController.swift`, `docs/dictation-paste-pipeline.md`
- Yap: Chromium-safe paste with guarded restore, `Sources/Services/TextInjector.swift`
- Blurt: layout-aware ⌘V, smart leading space, password-field handling, `Sources/BlurtEngine/Injection/`
- OpenSuperWhisper: layout-aware ⌘V for Dvorak and non-Latin layouts, `OpenSuperWhisper/Utils/ClipboardUtil.swift`
- opentypeless: Windows `SendInput` chunking and modifier-release guard, `src-tauri/src/output/`
- OpenWhispr: native paste helpers, `resources/macos-fast-paste.swift`, `resources/windows-fast-paste.c`, `resources/linux-fast-paste.c`
- hex: Wayland paste through portals and `wtype`, `src/linux/paste.rs`, `src/linux/remote_desktop.rs`
- ⚠️ FluidVoice: paste read-back verification, `Sources/Fluid/Services/PasteDeliveryCoordinator.swift`, `PasteVerifier.swift`
- ⚠️ TypeWhisper Windows: clipboard transaction that stays out of Win+V history, `src/TypeWhisper.WinUI/Platform/WindowsClipboardTransaction.cs`
- ⚠️ OpenLess: insertion through an input method instead of paste (Windows TSF, Linux fcitx5), `openless-all/windows/ime/src/text_service.cpp`, `openless-all/linux/fcitx5-plugin/openless.cpp`

**AI cleanup prompts and guards**

- FreeFlow: cleanup and edit-mode prompts plus a guard for "the model answered instead of cleaning", `Sources/PostProcessingService.swift`, `Sources/TranscriptTextCore.swift`
- Amical: formatter prompt with app-type rules and text before/after the cursor, `apps/desktop/src/pipeline/providers/formatting/formatter-prompt.ts`
- Handy: short default prompt with an injection guard, `src-tauri/src/settings.rs` (around line 857)
- Muesli: cleanup prompt with an output guard that falls back to the raw transcript, `MuesliCleanupV2Prompt.swift`; LLM-free filler removal, `FillerWordFilter.swift`
- Blurt: cleanup, rewrite and compose prompts with an eval harness, `Sources/BlurtAssemblyAI/CleanupInstruction.swift`, `evals/dictation-prompt/`
- OpenWhispr: cleanup prompt with tone suffix, `src/locales/en/prompts.json`, `src/config/prompts/toneStyle.ts`
- Yap: structured output and a word-overlap "faithfulness" fallback for small models, `Sources/Services/TranscriptCleanupService.swift`
- Diction: "never answer the dictation" rule and a 75% word-retention guard, `gateway/llm.go`
- CapsWriter-Offline: few-shot "do not answer, do not execute" examples, `LLM/default.py`
- voxtype: JSON edit-list mode and fail-open behaviour, `src/output/post_process.rs`
- ⚠️ VoiceInk: stage order and context-tagged prompt, `VoiceInk/Features/Recording/Workflows/TranscriptionPipeline.swift`, `VoiceInk/Core/Enhancement/AIPrompts.swift`
- ⚠️ VoiceTypr: prompt layering (base, preset, app-category hint, known terms), `src-tauri/src/ai/prompts.rs`
- ⚠️ FluidVoice: JSON-wrapped transcript so the model never answers dictated questions, `Sources/Fluid/Services/DictationPromptRequest.swift`

**Context awareness**

- Amical: native helpers that read accessibility context, `packages/native-helpers`
- opentypeless: app-family detection feeding a layered prompt, `src-tauri/src/app_detector/`, `src-tauri/src/llm/context_policy.rs`
- FreeFlow: window metadata plus a screenshot summarised by a vision model (sends screenshots to a third party by default, so think about consent)
- ⚠️ VoiceInk: modes keyed on app bundle ID or browser URL, `VoiceInk/Features/Modes/State/ModeConfig.swift`
- ⚠️ OpenLess: cursor-context capture via macOS Accessibility and Windows UI Automation, `openless-all/app/src-tauri/src/host_document/`
- ⚠️ TypeWhisper Windows: caret context and browser URL through UI Automation, `src/TypeWhisper.WinUI/InsertionContextReader.cs`, `WindowsBrowserTargetReader.cs`
- ⚠️ Tambourine: treats window titles and URLs as untrusted prompt input, `server/processors/context_manager.py`

**Dictionary, snippets, voice editing**

- Handy: fuzzy custom-word matching (edit distance plus Soundex), `src-tauri/src/audio_toolkit/text.rs`
- CapsWriter-Offline: phoneme-level fuzzy hotwords that double as snippets, `core/client/hotword/`
- Muesli: fuzzy dictionary matcher, `native/MuesliNative/Sources/MuesliCore/CustomWordMatcher.swift`
- OpenWhispr: selection-edit protocol, `src/helpers/selectionEditing.js`
- CapsWriter-Offline: voice-prefix role routing with selected text as context, `core/client/llm/llm_role_detector.py`
- ⚠️ OpenLess: voice editing of selected text, `openless-all/app/crates/openless-core/src/selection_voice_service.rs`

**Releases, signing, updates**

- Handy: Tauri updater with minisign, Apple notarization, Azure Trusted Signing, `.github/workflows/build.yml`
- Muesli: signing, notarization and Sparkle appcast scripts, `scripts/release.sh`, `scripts/notarize_app.sh`
- hex: per-OS signature-verifying updater, `src/updater/`
- Do not copy FreeFlow's updater: it mounts the downloaded DMG with `-noverify` and checks no signature.

## How the paid ones charge

Several of these projects are sold, which is directly relevant to our plan.

| Project | Model | How it is enforced (from source) |
| --- | --- | --- |
| VoiceInk ⚠️ | One-time license, per-device limit. Listed at $25 / $39 / $49 for 1 / 2 / 3 Macs | Polar.sh license-key API called straight from the app; 7-day trial; after expiry the app keeps working but prefixes every transcript with an upgrade message |
| TypeWhisper ⚠️ | Free for personal use, paid keys for work, lifetime variants; App Store edition | Polar.sh keys re-validated every 7 days; StoreKit in the App Store build; premium modules in a private repo |
| VoiceTypr ⚠️ | Trial, then lifetime license | Own server (`api.voicetypr.com`) with a device hash; recording is blocked when the license is expired |
| opentypeless | Free app, paid cloud tier | Account, subscription and quota layer against a backend that is not in the repo |
| OpenWhispr | Free app, hosted cloud tier | Accounts and Stripe billing through a private backend; free cloud tier capped at 2,000 words per week |
| Voquill ⚠️ | Free tier with daily word limit, paid plans | Stripe on desktop, RevenueCat on mobile; backend not in the repo |
| Dictus (iOS) | Subscription or lifetime | StoreKit products in the MIT repo: €4.99 monthly, €39.99 yearly, €149.99 lifetime (French storefront in its StoreKit test config), 14-day trial |
| BiBi Keyboard (Android) | Open core | Closed Pro app, $5.49 one-time, holds dictionary and context features |
| DictateKeyboard (Android) | Paid download plus prepaid minutes | Play Billing credit packs; wallet and metering backend source is in `cloud/` |

Lessons from VoiceInk's implementation (see its [teardown](teardowns/Beingpax__VoiceInk.md)):

- Calling a merchant-of-record license API from the client needs no backend of our own.
- Its weaknesses are worth avoiding: the key is never re-checked after activation (refunds go unnoticed), an
  unreadable Keychain fails open to "licensed", deactivating grants a fresh trial, and there is no signed
  license payload.
- A soft paywall (the app keeps working, with a nag) avoids locking a paying user out when a server is down.

## Tier B: 100+ stars or curated, rated from repo facts

| Est. rating | Project | ★ | License | Stack | Platforms | Speech engines in code | What it is |
| ---: | --- | ---: | --- | --- | --- | --- | --- |
| ~7.5 | [joewongjc/type4me](https://github.com/joewongjc/type4me) | 1.6k | ✅ MIT | Swift (native) | macOS, iOS | sherpa-onnx, MLX, Moonshine, SenseVoice/FunASR, …, cloud | MacOS/iOS 语音输入法，实时识别、大模型文本优化、全本地存储 |
| ~7.0 | [amywork777/lipflow](https://github.com/amywork777/lipflow) | 727 | ✅ MIT | Python | macOS | MLX | Wispr Flow for your lips: hold a key, silently mouth words, and they're typed at your cursor. Runs locally on… |
| ~7.0 | [tornikegomareli/Talkify](https://github.com/tornikegomareli/Talkify) | 599 | ✅ MIT | Swift (native) | macOS | Apple Speech | Lightning-fast, free, local first voice dictation for macOS with on-device transcription |
| ~7.0 | [karansinghgit/speaktype](https://github.com/karansinghgit/speaktype) | 598 | ✅ MIT | Tauri (Rust + React) | not stated | whisper.cpp, WhisperKit, Parakeet, FluidAudio, … | 100% offline, open-source, Voice Dictation app on any OS |
| ~7.0 | [opennookorg/betterwispr](https://github.com/opennookorg/betterwispr) | 546 | ✅ Apache-2.0 | Swift (native) | macOS | whisper.cpp, WhisperKit, Parakeet, FluidAudio, …, cloud | Free, open-source, local-first dictation app for macOS. Hold a shortcut, speak, and text is typed into any ap… |
| ~7.0 | [missuo/koe](https://github.com/missuo/koe) | 456 | ✅ MIT | Rust | macOS | sherpa-onnx, MLX, Qwen-ASR, Apple Speech, cloud | A background-first macOS voice input tool. Press a hotkey, speak, and the corrected text is pasted into whate… |
| ~7.0 | [AbhishekBarali/SpeakoFlow](https://github.com/AbhishekBarali/SpeakoFlow) | 409 | ✅ MIT | Tauri (Rust + React) | macOS, Windows, Linux | whisper.cpp, Parakeet, sherpa-onnx, transcribe-rs, …, cloud | Free, open-source offline voice dictation for Windows, macOS, and Linux. A Wispr Flow alternative with an AI… |
| ~7.0 | [kristoferlund/ostt](https://github.com/kristoferlund/ostt) | 317 | ✅ MIT | Rust | Linux | whisper.cpp, faster-whisper, Parakeet, Moonshine, …, cloud | Open source voice-to-text for the terminal. Record from a hotkey, transcribe with any provider, pipe to AI or… |
| ~7.0 | [Knuckles92/OpenWhisper](https://github.com/Knuckles92/OpenWhisper) | 303 | ✅ MIT | Python | macOS, Windows, Linux | whisper.cpp, faster-whisper, Parakeet, MLX, …, cloud | Local-first desktop app for dictation, meeting notes, audio files, and narrated walkthroughs on Windows, macO… |
| ~7.0 | [cmagnussen/blitztext-app](https://github.com/cmagnussen/blitztext-app) | 295 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, cloud | Local-first dictation for macOS. Speak, text, done. Parakeet or Whisper on your Mac, writing modes with Apple… |
| ~7.0 | [basnijholt/agent-cli](https://github.com/basnijholt/agent-cli) | 241 | ✅ MIT | Python | macOS | faster-whisper, Parakeet, MLX, Qwen-ASR, cloud | Local transcription, agentic coding worktree management, RAG and memory proxies, TTS and STT servers with sma… |
| ~7.0 | [zephyr4123/speakmore](https://github.com/zephyr4123/speakmore) | 215 | ✅ MIT | Electron | macOS, Windows | sherpa-onnx, SenseVoice/FunASR, Qwen-ASR, Windows Speech, cloud | SpeakMore：口述成文，划词即译。开源、免费的语音输入与翻译工具，支持 Mac 与 Windows：语音输入、语音翻译、划词翻译。兼容 Gemini、OpenAI、通义千问、DeepSeek、Kimi、智谱 GL… |
| ~7.0 | [drajb/whisper-local](https://github.com/drajb/whisper-local) | 206 | ✅ MIT | Python | macOS, Windows | whisper.cpp, faster-whisper, sherpa-onnx, cloud | Free, open-source, 100% offline AI dictation for Windows & macOS. Wispr Flow / Dragon alternative. Push-to-ta… |
| ~7.0 | [BuildWithAIs/voicekey](https://github.com/BuildWithAIs/voicekey) | 185 | ✅ MIT | Electron | macOS, Windows | sherpa-onnx, SenseVoice/FunASR, cloud | Voice to text, one key to input. |
| ~7.0 | [Kuberwastaken/megaphone](https://github.com/Kuberwastaken/megaphone) | 181 | ✅ MIT | Swift (native) | macOS | Apple Speech | Free, private, on-device dictation for Mac, powered by Apple's SpeechAnalyzer and Foundation Models. |
| ~7.0 | [y0sif/whisrs](https://github.com/y0sif/whisrs) | 159 | ✅ MIT | Rust | Linux | whisper.cpp, Parakeet, sherpa-onnx, Moonshine, …, cloud | Voice for the Linux desktop: dictation, read-aloud, and voice-driven LLM commands. Wayland & X11: Hyprland, S… |
| ~7.0 | [wookat/speaktype](https://github.com/wookat/speaktype) | 108 | ✅ MIT | Electron | macOS, Windows | whisper.cpp, faster-whisper, Parakeet, sherpa-onnx, …, cloud | Hold a key, speak, release — your words land at the cursor in any app. Open-source, local-first AI voice typi… |
| ~7.0 | [MSKazemi/yazses](https://github.com/MSKazemi/yazses) | 40 | ✅ Apache-2.0 | Python | macOS, Windows, Linux | whisper.cpp, faster-whisper, Parakeet, sherpa-onnx, …, cloud | Free, open-source, fully-offline-by-default voice dictation for Linux (X11 & Wayland), macOS & Windows. Hold… |
| ~6.5 | [humanitas-labs/parrot](https://github.com/humanitas-labs/parrot) | 1.4k | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet | Ultra-minimalist macOS dictation. |
| ~6.5 | [hehehai/VoxtMini](https://github.com/hehehai/VoxtMini) | 927 | ✅ Apache-2.0 | Go | macOS | Parakeet, MLX, SenseVoice/FunASR, Qwen-ASR, …, cloud | Voice input for macOS on local models: transcribe, translate and rewrite in any app. The successor of Voxt. |
| ~6.5 | [google-gemini/jot-gemini-transcribe-macOS](https://github.com/google-gemini/jot-gemini-transcribe-macOS) | 559 | ✅ Apache-2.0 | Swift (native) | macOS | cloud | Gemini 3.5 Transcribe demo. Hold a key. Speak. It types. Smart dictation for macOS. |
| ~6.5 | [AGIHunt/blurt](https://github.com/AGIHunt/blurt) | 501 | ✅ MIT | Tauri (Rust + React) | macOS | faster-whisper, Parakeet, sherpa-onnx, MLX, …, cloud | The keyboard for the agent era: dictation, copy text from screen, translation, snaps and screen recordings fo… |
| ~6.5 | [freestyle-voice/freestyle](https://github.com/freestyle-voice/freestyle) | 491 | ✅ MIT | Electron | not stated | whisper.cpp, Parakeet, MLX, SenseVoice/FunASR, …, cloud | An intelligent voice companion for dictation, writing, and proactive reminders |
| ~6.5 | [infiniV/VoiceFlow](https://github.com/infiniV/VoiceFlow) | 439 | ✅ MIT | TypeScript | Windows, Linux | faster-whisper, cloud | Local voice dictation and meeting recorder for Windows + Linux. Hold a hotkey to dictate, or record long-form… |
| ~6.5 | [TarunTomar122/better-voice](https://github.com/TarunTomar122/better-voice) | 283 | ✅ MIT | Swift (native) | macOS | whisper.cpp, Parakeet, FluidAudio | Voice dictation with the screen context you point at. |
| ~6.5 | [mazdak/AudioWhisper](https://github.com/mazdak/AudioWhisper) | 261 | ✅ MIT | Swift (native) | macOS | whisper.cpp, WhisperKit, Parakeet, MLX, cloud | A lightweight macOS menu bar app for quick audio transcription using OpenAI Whisper or Google Gemini. Press a… |
| ~6.5 | [karolswdev/HoldSpeak](https://github.com/karolswdev/HoldSpeak) | 245 | ✅ Apache-2.0 | Tauri (Rust + React) | macOS, Linux | WhisperKit, faster-whisper, Parakeet, MLX, cloud | Cross-platform local voice typing and meeting transcription for macOS and Linux. |
| ~6.5 | [fayazara/Kaze](https://github.com/fayazara/Kaze) | 229 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, …, cloud | Local speech to text app - Talk instead of typing. |
| ~6.5 | [human37/open-wispr](https://github.com/human37/open-wispr) | 228 | ✅ MIT | Swift (native) | macOS | whisper.cpp | Local, private voice dictation for macOS |
| ~6.5 | [VladUZH/qwen-scribe](https://github.com/VladUZH/qwen-scribe) | 225 | ✅ Apache-2.0 | Python | macOS | MLX, Qwen-ASR | Private, local transcription and system-wide dictation for Apple Silicon. |
| ~6.5 | [PinW/whisper-key-local](https://github.com/PinW/whisper-key-local) | 204 | ✅ MIT | Python | not stated | faster-whisper, sherpa-onnx | Global hotkeys to record speech and transcribe directly to your cursor |
| ~6.5 | [qinxujunai/VoiceFlow](https://github.com/qinxujunai/VoiceFlow) | 199 | ✅ MIT | Python | Windows | sherpa-onnx, SenseVoice/FunASR, Qwen-ASR | Windows 离线语音输入。在当前光标听写，终稿保留在剪贴板与本地历史；无需登录，录音和识别不上传。 |
| ~6.5 | [sebsto/wispr](https://github.com/sebsto/wispr) | 165 | ✅ Apache-2.0 | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, … | Privacy-first voice dictation for macOS — powered by on-device Whisper AI. No cloud, no tracking. |
| ~6.5 | [Blueturboguy07/WhimprFlow](https://github.com/Blueturboguy07/WhimprFlow) | 156 | ✅ MIT | Tauri (Rust + React) | macOS, Windows | whisper.cpp, Parakeet, FluidAudio, cloud | Local-first cross-platform voice dictation (proof of concept). macOS built & working; Windows built but untes… |
| ~6.5 | [Darlingfxx02/no-tipe-releases](https://github.com/Darlingfxx02/no-tipe-releases) | 153 | ✅ Apache-2.0 | Tauri (Rust + React) | macOS, Windows | whisper.cpp, Parakeet, sherpa-onnx, Voxtral, cloud | Free desktop dictation for macOS and Windows. Speak messages, emails and notes into your apps with local or c… |
| ~6.5 | [PMKang/akang-ai-voice-input](https://github.com/PMKang/akang-ai-voice-input) | 151 | ✅ MIT | TypeScript | macOS | SenseVoice/FunASR, Qwen-ASR, cloud | 阿康 AI 语音输入法：基于 Qwen Omni Realtime 的 macOS 个人语音输入工具 |
| ~6.5 | [n0an/VivaDicta](https://github.com/n0an/VivaDicta) | 145 | ✅ MIT | Swift (native) | iOS | WhisperKit, Parakeet, FluidAudio, MLX, …, cloud | iOS & watchOS speech-to-text app with AI voice keyboard, on-device RAG, and chat with your notes - powered by… |
| ~6.5 | [writingmate/aidictation](https://github.com/writingmate/aidictation) | 138 | ✅ MIT | Swift (native) | macOS, Windows, iOS, Android | Parakeet, FluidAudio, Windows Speech, cloud | Open-source speech-to-text and dictation app for macOS, Windows, iPhone, iPad, and Android, with offline reco… |
| ~6.5 | [Arsture/whispree](https://github.com/Arsture/whispree) | 134 | ✅ MIT | Swift (native) | macOS | WhisperKit, MLX, Qwen-ASR, cloud | Free, fully local macOS menu bar app for speech-to-text with LLM post-processing. Open-source SuperWhisper al… |
| ~6.5 | [janisbelozerovs-dev/murmur](https://github.com/janisbelozerovs-dev/murmur) | 129 | ✅ MIT | Swift (native) | macOS | whisper.cpp, WhisperKit, Parakeet, FluidAudio, …, cloud | Private, on-device voice dictation for macOS |
| ~6.5 | [impossibleG/phorminx](https://github.com/impossibleG/phorminx) | 114 | ✅ MIT | Tauri (Rust + web) | Windows | whisper.cpp, Vosk, Windows Speech, cloud | A local-first Windows application for dictation and meeting transcription, with searchable notes, optional lo… |
| ~6.5 | [iamarunbrahma/purr](https://github.com/iamarunbrahma/purr) | 109 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio | Free, open-source dictation app for Mac. Offline voice to text in any app, plus private meeting notes. A loca… |
| ~6.5 | [maxwhipw/marmalade-stt-android](https://github.com/maxwhipw/marmalade-stt-android) | 99 | ✅ MIT | Kotlin (Android) | Android | Parakeet, sherpa-onnx, Moonshine, SenseVoice/FunASR, … | Offline, private speech-to-text for Android: a voice input engine for FUTO Keyboard and other keyboards and a… |
| ~6.5 | [Mor-Li/Whisper-Input-Next](https://github.com/Mor-Li/Whisper-Input-Next) | 95 | ✅ MIT | Python | not stated | whisper.cpp, cloud | 🎤 开源语音输入工具 \| 比 Typeless 更早的免费方案！ \| 真的很好用！！！支持豆包流式ASR、OpenAI GPT-4o Transcribe、本地Whisper。按下快捷键说话，文字自动输入到光标处。 🎤… |
| ~6.5 | [Cassini-Research/Juno](https://github.com/Cassini-Research/Juno) | 69 | ✅ MIT | Python | macOS | faster-whisper, Parakeet, sherpa-onnx, MLX, …, cloud | Juno is a private Mac voice layer for writing, rewriting, and taking actions. |
| ~6.0 | [mkiol/dsnote](https://github.com/mkiol/dsnote) | 1.7k | 🟡 MPL-2.0 | TypeScript | Linux | whisper.cpp, faster-whisper, Parakeet, Qwen-ASR, …, cloud | Speech Note Linux app. Note taking, reading and translating with offline Speech to Text, Text to Speech and M… |
| ~6.0 | [233stone/vocotype-cli](https://github.com/233stone/vocotype-cli) | 1.0k | ✅ Apache-2.0 | Python | macOS, Windows | SenseVoice/FunASR | VocoType 是一款运行在本地端侧的隐私安全语音输入工具，通过快捷键即可将语音实时转换为文字并自动输入到当前应用。支持语音转文字MCP、AI 优化文本、自定义替换词典、录音视频转文字等功能，让语音输入更高效、更安全。 |
| ~6.0 | [moona3k/macparakeet](https://github.com/moona3k/macparakeet) | 796 | ⚠️ GPL-3.0 | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, cloud | Fast, private, local-first voice app for Apple Silicon Macs — dictation, file/media transcription, meeting re… |
| ~6.0 | [soupslurpr/Transcribro](https://github.com/soupslurpr/Transcribro) | 770 | ✅ ISC | Kotlin (Android) | Android | whisper.cpp | Private and on-device speech recognition keyboard and service for Android. |
| ~6.0 | [J3n5en/voicekey](https://github.com/J3n5en/voicekey) | 670 | ✅ Apache-2.0 | Tauri (Rust + Svelte) | macOS | cloud | macOS hold-to-talk / tap-to-talk dictation with Doubao & WeType ASR |
| ~6.0 | [woheller69/whisperIME](https://github.com/woheller69/whisperIME) | 662 | ✅ MIT | Java (Android) | Android |  | Android Input Method Editor (IME) based on Whisper |
| ~6.0 | [watzon/pindrop](https://github.com/watzon/pindrop) (archived) | 622 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, SenseVoice/FunASR, …, cloud | Discontinued. Replaced by Sayso (https://justsayso.app). A native macOS menu bar dictation app using local sp… |
| ~6.0 | [open-software-network/os-clovy](https://github.com/open-software-network/os-clovy) | 360 | ✅ MIT | Tauri (Rust + React) | macOS | Parakeet, cloud | Private AI on your Mac. Chat, dictation, meeting notes, and a local agent in one open source workspace. |
| ~6.0 | [notune/android_transcribe_app](https://github.com/notune/android_transcribe_app) | 355 | ✅ MIT | Java (Android) | Android | whisper.cpp, Parakeet, SenseVoice/FunASR, cloud | Offline voice input keyboard & live subtitle tool for Android |
| ~6.0 | [devonmochi/byetype](https://github.com/devonmochi/byetype) | 312 | ✅ MIT | Tauri (Rust + React) | macOS, Windows, iOS | cloud | ByeType 是一个 Markdown 驱动的 AI 语音输入工具，用多模态大模型直接处理原始音频（使用自己的APIKEY），编辑 Markdown 文件即可自定义专有词汇、转录规则和格式化策略，人名、术语、口水词、… |
| ~6.0 | [MaximeRivest/maivi](https://github.com/MaximeRivest/maivi) | 295 | ✅ MIT | Python | macOS | Parakeet | Maivi - My AI Voice Input: Real-time voice-to-text local on cpu better than whisper with hotkey support |
| ~6.0 | [cyx2333hhh/talk-type](https://github.com/cyx2333hhh/talk-type) | 291 | ✅ MIT | Swift (native) | macOS | whisper.cpp, Apple Speech, cloud | macOS AI 语音输入工具，支持中文与中英混合识别、AI 文本整理、上下文格式匹配和本地优先。 |
| ~6.0 | [Aayush9029/petal](https://github.com/Aayush9029/petal) | 280 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, …, cloud | Petal is a native macOS menu bar app for fast, local-first audio transcription. |
| ~6.0 | [saurabhav88/EnviousWispr](https://github.com/saurabhav88/EnviousWispr) | 231 | ⚠️ GPL-3.0 | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, …, cloud | Free, on-device AI dictation and meeting notes for macOS. Sub-second dictation with Parakeet and Whisper on A… |
| ~6.0 | [ykdojo/super-voice-assistant](https://github.com/ykdojo/super-voice-assistant) | 218 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, cloud | macOS voice assistant with global hotkeys - transcribe speech to text with offline models (WhisperKit or Para… |
| ~6.0 | [zugaldia/speedofsound](https://github.com/zugaldia/speedofsound) | 215 | ✅ MIT | Kotlin | Linux | Parakeet, sherpa-onnx, Whisper (Python), cloud | Voice typing for the Linux desktop. |
| ~6.0 | [Jeffrey0117/SpeakSlow](https://github.com/Jeffrey0117/SpeakSlow) | 214 | ✅ Apache-2.0 | Electron | Windows | sherpa-onnx, SenseVoice/FunASR, Windows Speech, cloud | 專為中文打造的本地語音輸入。100% 本機、不上雲，講完直接貼到游標處，特別適合用語音跟 AI 對話。 |
| ~6.0 | [liamadsr/macOS-speech-to-text-open-source](https://github.com/liamadsr/macOS-speech-to-text-open-source) | 192 | ✅ MIT | Swift (native) | macOS | whisper.cpp, Apple Speech | Native macOS speech-to-text app with active speech detection and amazing intuitive UX. Help us make this the… |
| ~6.0 | [yyyzl/push-2-talk](https://github.com/yyyzl/push-2-talk) | 184 | ✅ MIT | Tauri (Rust + React) | Windows | SenseVoice/FunASR, Qwen-ASR, cloud | PushToTalk 是一个高性能的桌面语音输入工具。它不仅仅是一个语音转文字工具，更集成了大语言模型（LLM）能力。你可以按住 Ctrl+Win 说话，松开后应用会自动将你的语音转为文字，并根据你的设定进行润色、翻译… |
| ~6.0 | [xinkyle/Voconly](https://github.com/xinkyle/Voconly) | 164 | ✅ MIT | Tauri (Rust + React) | macOS, Windows | whisper.cpp, Parakeet, transcribe-rs, Moonshine, …, cloud | 本地优先 AI 语音输入工具 \| Local-first AI voice typing tool. 支持 Whisper/SenseVoice/Parakeet/Qwen asr，离线可用，LLM 智能润色. Ope… |
| ~6.0 | [lilong7676/doubao-murmur](https://github.com/lilong7676/doubao-murmur) | 157 | ✅ MIT | Tauri (Rust + web) | macOS, Windows, Linux |  | 极简语音输入法，利用豆包 Web 语音识别实现全局听写。支持 macOS 、Windows 与 Linux/SteamOS（Steam Deck 手柄一键语音输入） |
| ~6.0 | [AshBuk/dabri](https://github.com/AshBuk/dabri) | 133 | ✅ MIT | Go | Linux | whisper.cpp, Parakeet | Dabri • Native Linux Speech-to-Text (STT) • Offline, Privacy-First |
| ~6.0 | [arpitpatel25/unmute-dictation](https://github.com/arpitpatel25/unmute-dictation) | 130 | ✅ MIT | Electron | macOS | whisper.cpp, faster-whisper, cloud | Fast, local, bring-your-own-Groq-key voice dictation for macOS |
| ~6.0 | [moznoazachem/giga-pisar](https://github.com/moznoazachem/giga-pisar) | 128 | ✅ MIT | Swift (native) | macOS | cloud | Гига Писарь: бесплатная локальная русская диктовка для macOS на GigaAM v3. Зажал правый ⌘, сказал, отпустил.… |
| ~6.0 | [r3dbars/transcripted](https://github.com/r3dbars/transcripted) | 99 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio | Record meetings and dictation on your Mac. Everything becomes plain Markdown files that Claude, Codex, or any… |
| ~5.5 | [Kieirra/murmure](https://github.com/Kieirra/murmure) | 1.2k | ⚠️ AGPL-3.0 | Tauri (Rust + React) | macOS, Windows, Linux | Parakeet, cloud | Fully local, private and cross platform Speech-to-Text with LLM Post-processing |
| ~5.5 | [VocaHQ/vocalinux](https://github.com/VocaHQ/vocalinux) | 1.1k | ⚠️ AGPL-3.0 | Python | Linux | whisper.cpp, WhisperKit, faster-whisper, Parakeet, …, cloud | Free, open-source, 100% offline voice dictation for Linux. Speak and type anywhere via whisper.cpp, Whisper &… |
| ~5.5 | [redheadesign/music-island](https://github.com/redheadesign/music-island) | 698 | ⚠️ GPL-3.0 | Tauri (Rust + React) | Windows | Parakeet, transcribe-rs, Moonshine, SenseVoice/FunASR, …, cloud | Music controls, local dictation, voice processing and assistant limits at the top edge of your Windows deskto… |
| ~5.5 | [crosswk/SayIt](https://github.com/crosswk/SayIt) | 511 | ⚠️ AGPL-3.0 | Tauri (Rust + React) | macOS, Windows | whisper.cpp, faster-whisper, Parakeet, sherpa-onnx, …, cloud | Free, open-source voice typing for Windows and macOS — a Wispr Flow / Typeless alternative. Press a shortcut,… |
| ~5.5 | [WenJing95/SayKey](https://github.com/WenJing95/SayKey) | 473 | ✅ MIT | Electron | Windows | sherpa-onnx, SenseVoice/FunASR | A Speech-to-Text Input Method For Windows |
| ~5.5 | [Infatoshi/phonon](https://github.com/Infatoshi/phonon) | 402 | ⚠️ GPL-3.0 | Swift (native) | macOS | Parakeet, FluidAudio, sherpa-onnx, MLX, …, cloud | Fast, local, simple voice typing for macOS. |
| ~5.5 | [mylxsw/typeflux](https://github.com/mylxsw/typeflux) | 372 | ⚠️ AGPL-3.0 | Swift (native) | macOS | WhisperKit, sherpa-onnx, SenseVoice/FunASR, Qwen-ASR, …, cloud | An AI productivity app for Mac. Launch apps, find information, type with your voice, capture your screen, and… |
| ~5.5 | [jarrodwatts/claude-stt](https://github.com/jarrodwatts/claude-stt) (archived) | 364 | ✅ MIT | Python | not stated | faster-whisper, Moonshine | Speech-to-text input for Claude Code with live streaming dictation |
| ~5.5 | [jakovius/voxd](https://github.com/jakovius/voxd) | 309 | ✅ MIT | Python | Linux | whisper.cpp, cloud | VOXD is a speech-to-text, voice-typing, dictation software for linux distributions. It is an open-source, fre… |
| ~5.5 | [Kaljurand/K6nele](https://github.com/Kaljurand/K6nele) | 289 | ✅ Apache-2.0 | Java (Android) | Android |  | An Android app that offers speech-to-text user interfaces to other apps |
| ~5.5 | [LeonardoTrapani/hyprvoice](https://github.com/LeonardoTrapani/hyprvoice) (archived) | 272 | ✅ MIT | Go | Linux | whisper.cpp, Voxtral, cloud | Voice‑powered typing for Wayland/Hyprland desktops |
| ~5.5 | [AstraFoundry/Arion](https://github.com/AstraFoundry/Arion) | 202 | ⚠️ AGPL-3.0 | Go | macOS, Windows | sherpa-onnx, MLX, SenseVoice/FunASR, Qwen-ASR, cloud | Local-first voice input for macOS and Windows. On-device speech recognition, offline dictation, and local pol… |
| ~5.5 | [shlgd/SuperDictate](https://github.com/shlgd/SuperDictate) | 198 | ✅ MIT | Swift (native) | macOS | Parakeet, FluidAudio, MLX, Qwen-ASR, cloud | Fast, private, local dictation for Apple Silicon Macs. |
| ~5.5 | [Whamp/chirp-stt](https://github.com/Whamp/chirp-stt) | 195 | ✅ MIT | Python | Windows | Parakeet | Dictates into Windows apps with Parakeet on CPU only; aimed at locked-down corporate environments. |
| ~5.5 | [davimatosms/Arara-voice](https://github.com/davimatosms/Arara-voice) | 182 | ✅ MIT | Java | macOS, Windows | whisper.cpp, Windows Speech, cloud | Ditado por voz grátis, open source e 100% local para português do Brasil (Windows e macOS). Whisper no seu co… |
| ~5.5 | [VocaHQ/vocamac](https://github.com/VocaHQ/vocamac) | 168 | ⚠️ AGPL-3.0 | Swift (native) | macOS | whisper.cpp, WhisperKit, Parakeet, FluidAudio, …, cloud | Open-source, offline voice-to-text for macOS. Hold a hotkey, speak, text appears. Private on-device dictation… |
| ~5.5 | [sunerpy/voltip](https://github.com/sunerpy/voltip) | 140 | ⚠️ AGPL-3.0 | Tauri (Rust + React) | macOS, Windows, Linux, Android | sherpa-onnx, Moonshine, SenseVoice/FunASR, Qwen-ASR, cloud | Push-to-talk voice typing for Windows, macOS, Linux and Android. On-device or cloud speech recognition, AI po… |
| ~5.5 | [rselbach/jabber](https://github.com/rselbach/jabber) | 139 | ✅ MIT | Swift (native) | macOS | Parakeet, FluidAudio, MLX, Qwen-ASR, …, cloud | An open-source dictation tool for macOS |
| ~5.5 | [frankdierolf/whis](https://github.com/frankdierolf/whis) | 130 | ✅ MIT | Tauri (Rust + Vue) | Linux | whisper.cpp, Parakeet, transcribe-rs, Voxtral, cloud | Voice-to-text CLI for terminal users |
| ~5.5 | [stevyhacker/LokalBot](https://github.com/stevyhacker/LokalBot) | 126 | ⚠️ GPL-3.0 | Rust | macOS, Windows, Linux, iOS, Android | WhisperKit, Parakeet, FluidAudio, sherpa-onnx, …, cloud | Local-first AI meeting notes, screen recall, dictation, autocomplete, and read-only MCP for macOS, Windows, L… |
| ~5.5 | [primaprashant/hns](https://github.com/primaprashant/hns) | 121 | ✅ MIT | Python | not stated | faster-whisper | hns is a speech-to-text CLI tool to transcribe your voice from your microphone directly to clipboard. Integra… |
| ~5.5 | [entropyconquers/gpt-voice](https://github.com/entropyconquers/gpt-voice) | 112 | ✅ MIT | Swift (native) | macOS | cloud | A small, open-source Mac dictation app that uses your ChatGPT sign-in. Speak into T3 Code, your editor, or an… |
| ~5.5 | [trevornk/ramblr](https://github.com/trevornk/ramblr) | 111 | ⚠️ GPL-3.0 | Kotlin (Android) | Android | whisper.cpp, Parakeet, sherpa-onnx, Moonshine, …, cloud | Tap-to-dictate voice input for Android — on-device or cloud transcription, AI-powered cleanup styles, works i… |
| ~5.5 | [stephancill/ios-keyboard-dictation](https://github.com/stephancill/ios-keyboard-dictation) | 100 | ✅ MIT | Swift (native) | iOS | Apple Speech | iOS custom keyboard that dictates without switching to its app: mic capture via a hidden WKWebView |
| ~5.5 | [glimpse-hq/Glimpse](https://github.com/glimpse-hq/Glimpse) | 65 | ⚠️ AGPL-3.0 | Tauri (Rust + React) | macOS, Windows | whisper.cpp, Parakeet, Qwen-ASR, Apple Speech, …, cloud | Voice dictation & meeting recording that stays on your device. Open-source, local-first, and built for people… |
| ~5.5 | [ElwinLiu/handless](https://github.com/ElwinLiu/handless) | 64 | ✅ MIT | Tauri (Rust + React) | macOS | whisper.cpp, Parakeet, transcribe-rs, Moonshine, …, cloud | MacOS desktop speech-to-text. Private, offline, open-source. Choose your own STT (Speech to Text) providers,… |
| ~5.5 | [nitintf/dicta](https://github.com/nitintf/dicta) | 57 | ✅ MIT | Tauri (Rust + React) | macOS | whisper.cpp, WhisperKit, Apple Speech, cloud | Voice transcription app for macOS |
| ~5.0 | [matthartman/ghost-pepper](https://github.com/matthartman/ghost-pepper) | 3.2k | ⛔ none | Swift (native) | macOS | whisper.cpp, WhisperKit, Parakeet, FluidAudio, … | 100% private on-device voice models for speech-to-text and meeting transcription on macOS |
| ~5.0 | [fcitx5-vinput/fcitx5-vinput](https://github.com/fcitx5-vinput/fcitx5-vinput) | 661 | ⚠️ GPL-3.0 | C++ | Linux | faster-whisper, sherpa-onnx, Moonshine, SenseVoice/FunASR, …, cloud | Voice input for Fcitx5 — local and cloud ASR, LLM rewriting, cross-distro packages |
| ~5.0 | [Gremble-io/Detto](https://github.com/Gremble-io/Detto) | 518 | ⛔ custom | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX | On-device meeting capture, dictation, and vault-native knowledge layer for macOS. Nothing leaves your Mac. |
| ~5.0 | [kdsz001/typefree](https://github.com/kdsz001/typefree) | 404 | ⛔ none | Swift (native) | macOS | Qwen-ASR, cloud | Typefree 官网 · 开源 AI 语音输入与 API Key 配置教程 |
| ~5.0 | [LeonardNJU/VocoType-linux](https://github.com/LeonardNJU/VocoType-linux) | 304 | ⚠️ GPL-3.0 | C++ | macOS, Linux | SenseVoice/FunASR | 高性能 Linux & Mac 离线中文语音输入法，基于 Ali FunASR. ~0.1s 瞬时上屏，输入法级稳定性， 极高中文准确率、低资源占用(CPU Only).支持 IBus / Fcitx5 / Tahoe… |
| ~5.0 | [per-simmons/murmur-youtube](https://github.com/per-simmons/murmur-youtube) | 235 | ⛔ none | Swift (native) | macOS, Windows | Parakeet, FluidAudio, sherpa-onnx, Apple Speech | Push-to-talk dictation, on-device. Native macOS (Swift) and Windows (C#/Avalonia), sharing one behavioural co… |
| ~5.0 | [foges/whisper-dictation](https://github.com/foges/whisper-dictation) | 221 | ✅ MIT | Python | not stated | Apple Speech, Whisper (Python) | Dictation app based on the OpenAI speech-to-text models |
| ~5.0 | [FlaxXTT/Typeleast](https://github.com/FlaxXTT/Typeleast) | 124 | ⚠️ GPL-3.0 | Swift (native) | macOS, Windows | sherpa-onnx, MLX, SenseVoice/FunASR, Qwen-ASR, cloud | TypeLeast：按一下快捷键说话，本机识别（SenseVoice），用你自己的大模型 API Key 整理成通顺文字，直接写进光标处。macOS + Windows 11。 |
| ~5.0 | [alex-vt/WhisperInput](https://github.com/alex-vt/WhisperInput) | 114 | ✅ MIT | Java (Android) | Android | whisper.cpp | Offline voice input panel & keyboard with punctuation for Android. |
| ~5.0 | [Sorasukiawa/VoxPalm](https://github.com/Sorasukiawa/VoxPalm) | 102 | ⚠️ GPL-3.0 | Swift (native) | macOS | whisper.cpp, Apple Speech | 掌声 VoxPalm：按住说话，松手出字。把遥控器和无线麦变成 Mac 的语音按钮 · Hold to talk, release to type: turn remotes and wireless mics int… |
| ~5.0 | [BaderJabri/Whisper4Windows](https://github.com/BaderJabri/Whisper4Windows) | 51 | ✅ MIT | Tauri (Rust + web) | Windows | faster-whisper, cloud |  |
| ~4.5 | [Gloridust/WowType](https://github.com/Gloridust/WowType) | 1.2k | ⛔ none | Rust | Linux | whisper.cpp, sherpa-onnx, SenseVoice/FunASR, cloud | 像微信输入法一样顺手的Linux输入法：长句一次打完、按错键也能认出来、纯离线语音输入、实时翻译，越用越懂你。 |
| ~4.5 | [savbell/whisper-writer](https://github.com/savbell/whisper-writer) | 1.1k | ⚠️ GPL-3.0 | Python | not stated | faster-whisper, cloud | 💬📝 A small dictation app using OpenAI's Whisper speech recognition model. |
| ~4.5 | [homelab-00/TranscriptionSuite](https://github.com/homelab-00/TranscriptionSuite) | 820 | ⚠️ GPL-3.0 | Electron | macOS, Windows, Linux | whisper.cpp, faster-whisper, Parakeet, MLX, …, cloud | A fully local and private Speech-To-Text app, offering multiple model backends, diarization & calendar mode -… |
| ~4.5 | [futo-org/voice-input](https://github.com/futo-org/voice-input) | 365 | ⛔ custom | Kotlin (Android) | Android | whisper.cpp, Parakeet, Moonshine | Offical FUTO Keyboard Issue Tracker and Source Mirror of https://gitlab.futo.org/keyboard/voiceinput |
| ~4.5 | [10xChengTu/input0](https://github.com/10xChengTu/input0) | 305 | ⛔ custom | Tauri (Rust + React) | macOS | whisper.cpp, sherpa-onnx, Moonshine, SenseVoice/FunASR, cloud | Input0 — A macOS voice input tool: hold a hotkey to record, release to transcribe locally via STT, refine wit… |
| ~4.5 | [themanyone/whisper_dictation](https://github.com/themanyone/whisper_dictation) | 295 | ⚠️ GPL-2.0 | Python | not stated | whisper.cpp, cloud | Private voice keyboard, agent, AI chat, images, webcam, recordings, voice control with >= 4 GiB of VRAM. |
| ~4.5 | [yusufipk/dikte](https://github.com/yusufipk/dikte) | 219 | ⚠️ GPL-3.0 | Python | Linux | whisper.cpp, faster-whisper, Parakeet, Voxtral, cloud | Voice-to-text dictation app. |
| ~4.5 | [GravityPoet/ChordVox](https://github.com/GravityPoet/ChordVox) | 180 | ⚠️ AGPL-3.0 | Electron | macOS, Windows, Linux | whisper.cpp, Parakeet, sherpa-onnx, SenseVoice/FunASR, …, cloud | Your voice is the fastest keyboard. Speak freely, let AI polish, and paste right at your cursor. Free forever… |
| ~4.5 | [yc-2018/DoubaoVoiceIME](https://github.com/yc-2018/DoubaoVoiceIME) | 130 | ⛔ none | Python | Windows |  | 独立版豆包语音输入：按住快捷键说话，松开自动输入，支持托盘、可配置快捷键、开机自启 |
| ~4.5 | [dhruvyad/uttertype](https://github.com/dhruvyad/uttertype) | 117 | ✅ MIT | Python | macOS | cloud | Short code for dictation using OpenAI Whisper for transcription. |
| ~4.5 | [evoleinik/fnkey](https://github.com/evoleinik/fnkey) | 48 | ⚠️ GPL-3.0 | Rust | macOS | cloud | Hold Fn, speak, paste. Streaming Deepgram dictation for the macOS menu bar, with live paste and clipboard res… |
| ~4.0 | [marswaveai/TypeNo](https://github.com/marswaveai/TypeNo) | 907 | ⚠️ GPL-3.0 | Swift (native) | macOS | sherpa-onnx, SenseVoice/FunASR | A free, open source, privacy-first voice input app for macOS. |
| ~4.0 | [ElishaAz/Sayboard](https://github.com/ElishaAz/Sayboard) | 593 | ⚠️ GPL-3.0 | Kotlin (Android) | Android | Vosk | An open-source on-device voice IME (keyboard) for Android using the Vosk library. |
| ~4.0 | [egoist/whispo](https://github.com/egoist/whispo) | 462 | ⚠️ AGPL-3.0 | Electron | macOS, Windows | cloud | AI-powered dictation tool |
| ~4.0 | [themanyone/voice_typing](https://github.com/themanyone/voice_typing) | 160 | ⚠️ GPL-2.0 | Shell | Windows, Linux | whisper.cpp, Whisper (Python) | State-of-the-art offline (or networked) voice typing everywhere + text terminals (Linux or WFL session on Win… |
| ~4.0 | [gurjar1/OmniDictate](https://github.com/gurjar1/OmniDictate) | 158 | ⛔ custom | Python | Windows | faster-whisper, Parakeet, Moonshine, Qwen-ASR, … | Free, open-source, real-time dictation for Windows. Runs locally (no cloud!), uses AI, and types directly int… |
| ~4.0 | [giusmarci/openwhisp](https://github.com/giusmarci/openwhisp) | 153 | ⛔ none | Electron | macOS |  | Voice to text, entirely on your machine. Hold Fn, speak, release — transcribed, polished, and pasted. No clou… |
| ~4.0 | [j3soon/whisper-to-input](https://github.com/j3soon/whisper-to-input) | 143 | ⚠️ GPL-3.0 | Kotlin (Android) | Android | cloud | An Android keyboard that performs speech-to-text (STT/ASR) with OpenAI Whisper and input the recognized text;… |
| ~4.0 | [ZhangHanDong/vox](https://github.com/ZhangHanDong/vox) | 110 | ⚠️ AGPL-3.0 | Rust | macOS | Qwen-ASR | Voice input reimagined — speak in any language, type in any language. |
| ~4.0 | [papoteur-mga/elograf](https://github.com/papoteur-mga/elograf) | 84 | ⚠️ GPL-3.0 | TypeScript | not stated | Vosk | Utility for launching and configuring nerd-dictation |
| ~3.5 | [yetone/voice-input-src](https://github.com/yetone/voice-input-src) | 2.4k | ✅ MIT | - | macOS |  | No source code in the repo (docs or binaries only). |
| ~3.5 | [ideasman42/nerd-dictation](https://github.com/ideasman42/nerd-dictation) | 1.9k | ⚠️ GPL-3.0 | Python | not stated | Vosk | Simple, hackable offline speech to text - using the VOSK-API. |
| ~3.5 | [ErlichLiu/Whisper-Input](https://github.com/ErlichLiu/Whisper-Input) | 585 | ⛔ none | Python | not stated | SenseVoice/FunASR, cloud | 可以实现按下 Option 按钮开始录制，抬起按钮就结束录制，并调用 Groq Whisper Large V3 Turbo 模型进行转译，由于 Groq 的速度非常快，所以大部分的语音输入都可以在 1-2s 内反馈。… |
| ~3.5 | [QuantiusBenignus/blurt](https://github.com/QuantiusBenignus/blurt) | 111 | ⚠️ GPL-3.0 | JavaScript | Linux | whisper.cpp | Gnome shell extension for accurate OFFLINE speech to text input in Linux using whisper.cpp. Input text from s… |

## Tier C: 50–99 stars, rated from repo facts

| Est. rating | Project | ★ | License | Stack | Platforms | Speech engines in code | What it is |
| ---: | --- | ---: | --- | --- | --- | --- | --- |
| ~7.0 | [zkwi/VoxType](https://github.com/zkwi/VoxType) | 91 | ✅ MIT | Tauri (Rust + Svelte) | Windows | SenseVoice/FunASR, cloud | Privacy-conscious, open-source AI voice typing for Windows. |
| ~7.0 | [whispaste/whispaste](https://github.com/whispaste/whispaste) | 88 | ✅ MIT | Flutter | macOS, Windows, Linux | whisper.cpp, faster-whisper, Parakeet, sherpa-onnx, …, cloud | Press a hotkey, speak, and your words appear at the cursor. Free, open-source voice input for Windows, macOS… |
| ~7.0 | [quanru/doubao-say](https://github.com/quanru/doubao-say) | 88 | ✅ MIT | Python | Linux | cloud | Doubao-powered voice input for Linux, Wayland and Omarchy |
| ~7.0 | [ronb1964/TuxTalk](https://github.com/ronb1964/TuxTalk) | 71 | ✅ MIT | Python | Linux | whisper.cpp, faster-whisper, Parakeet, cloud | Free push-to-talk voice dictation for Linux. Hold a key, talk, let go. Works on Wayland and X11, runs offline… |
| ~7.0 | [jatinbishla/Umless](https://github.com/jatinbishla/Umless) | 68 | ✅ Apache-2.0 | Rust | macOS | Parakeet, sherpa-onnx, cloud | Local, open-source voice dictation that types what you meant: Parakeet/Whisper + a LoRA-tuned Qwen cleanup mo… |
| ~7.0 | [harry0703/FlashVoice](https://github.com/harry0703/FlashVoice) | 66 | ✅ Apache-2.0 | Tauri (Rust + Vue) | macOS, Windows | SenseVoice/FunASR, cloud | 本地优先的 macOS 与 Windows 语音输入工具，支持端侧 SenseVoice 识别、全局语音输入、文件转写及可选 AI 校对。Local-first voice dictation for macOS an… |
| ~7.0 | [ishangautam7/Talvio](https://github.com/ishangautam7/Talvio) | 60 | ✅ MIT | Tauri (Rust + React) | macOS, Windows, Linux, Android | whisper.cpp, Parakeet, sherpa-onnx, transcribe-rs, …, cloud | Talk to your computer: dictation into any app, a voice assistant that answers out loud and gets things done,… |
| ~7.0 | [urusaqqrun/jarvis-voice](https://github.com/urusaqqrun/jarvis-voice) | 55 | ✅ MIT | JavaScript | macOS | sherpa-onnx, SenseVoice/FunASR, cloud | JarvisVoice：自動語音輸入與操作（macOS 選單列小程式）。開著就自動收音，講的話寫進你正在用的 app；可從選單打開 AI 整理（OpenAI／DeepSeek／Claude，像 Typeless）、自動… |
| ~6.5 | [chayapats/oliv](https://github.com/chayapats/oliv) | 96 | ✅ MIT | Swift (native) | macOS | WhisperKit, faster-whisper, MLX, Qwen-ASR, …, cloud | Thai + English voice typing for Mac. Offline speech-to-text that types Thai-spoken tech words in English. Pus… |
| ~6.5 | [benmaster82/writher](https://github.com/benmaster82/writher) | 94 | ✅ MIT | Python | Windows | faster-whisper | 🎙️ Offline voice productivity for Windows - dictate text into any app and control a local AI assistant by voi… |
| ~6.5 | [AkuchiS/Yap](https://github.com/AkuchiS/Yap) | 80 | ✅ MIT | Python | macOS, Windows, Linux | whisper.cpp, faster-whisper, cloud | Free, offline voice dictation for macOS, Windows & Linux — hold a key, speak, and your words appear at the cu… |
| ~6.5 | [Elevate-Code/better-voice-typing](https://github.com/Elevate-Code/better-voice-typing) | 80 | ✅ MIT | Python | Windows | whisper.cpp, faster-whisper, Parakeet, cloud | Lightweight Python desktop app for Windows that improves upon Windows Voice Typing (Win+H) by offering superi… |
| ~6.5 | [Joelheile/voz](https://github.com/Joelheile/voz) | 67 | ✅ MIT | Swift (native) | macOS | Parakeet, FluidAudio, Apple Speech, cloud | Free, open source dictation for Mac. A Wispr Flow alternative that runs offline and grows with TypeScript ext… |
| ~6.5 | [xfreeze2/quill](https://github.com/xfreeze2/quill) | 64 | ✅ MIT | Swift (native) | macOS |  | Speak anywhere on macOS; the text lands where you point. Menu-bar dictation that writes into the focused fiel… |
| ~6.5 | [kdcokenny/OpenDictation](https://github.com/kdcokenny/OpenDictation) | 63 | ✅ MIT | Swift (native) | macOS | whisper.cpp, WhisperKit, Parakeet, FluidAudio, cloud | Mac-native dictation that just works – lives in the notch, zero setup, free forever |
| ~6.5 | [frank890417/open-dictate](https://github.com/frank890417/open-dictate) | 63 | ✅ MIT | Python | macOS | MLX, Qwen-ASR | Local-first Traditional Chinese dictation for macOS |
| ~6.5 | [bojieli/DoNotType](https://github.com/bojieli/DoNotType) | 56 | ✅ MIT | Swift (native) | macOS, Windows, iOS, Android | MLX, SenseVoice/FunASR, Qwen-ASR, Voxtral, cloud | Voice input that transcribes what you said, grounded in what's on your screen. macOS, Windows, Android, iOS. |
| ~6.5 | [larryxiao/openquack](https://github.com/larryxiao/openquack) | 55 | ✅ MIT | Swift (native) | macOS | whisper.cpp, WhisperKit, MLX, cloud | Voice dictation menu-bar app for macOS. Press a hotkey, speak, transcript appears at the cursor. Whisper runs… |
| ~6.5 | [davis7dotsh/inlay](https://github.com/davis7dotsh/inlay) | 52 | ✅ MIT | Swift (native) | macOS | whisper.cpp, Parakeet, MLX | Local-first dictation for macOS. Hold a key, speak, and type with on-device Whisper and MLX. |
| ~6.5 | [winidi/dictate](https://github.com/winidi/dictate) | 52 | ✅ MIT | Python | Linux | Parakeet, sherpa-onnx, cloud | Voice dictation to keyboard on Linux — cloud (Groq/OpenAI Whisper) or fully offline (Parakeet DE on CPU, no G… |
| ~6.5 | [ahmedhmam1994/voxscribe-ai-voice-dictation](https://github.com/ahmedhmam1994/voxscribe-ai-voice-dictation) | 52 | ✅ MIT | Python | Windows, Android | faster-whisper, Parakeet, sherpa-onnx, Moonshine, … | Free, open-source voice typing for Windows and Android. Hold a key or tap, talk, and the text is typed into a… |
| ~6.0 | [quailyquaily/coe](https://github.com/quailyquaily/coe) | 96 | ✅ Apache-2.0 | Go | Linux | whisper.cpp, SenseVoice/FunASR, Qwen-ASR, cloud | A zero-GUI Linux voice input tool. Press a hotkey, speak, press again, and the corrected text is pasted into… |
| ~6.0 | [hssstg/murmur](https://github.com/hssstg/murmur) | 91 | ✅ MIT | Swift (native) | macOS | Parakeet, sherpa-onnx, Moonshine, SenseVoice/FunASR, … | Free offline voice-to-text for macOS. Push-to-talk, works in any app. |
| ~6.0 | [iannuttall/natter](https://github.com/iannuttall/natter) | 84 | ✅ Apache-2.0 | Swift (native) | macOS | Parakeet, FluidAudio, MLX, Apple Speech | Fast, local-first dictation for macOS |
| ~6.0 | [basilysf1709/golos](https://github.com/basilysf1709/golos) | 75 | ✅ MIT | Go | macOS | cloud | Lightweight Wispr Flow Alternative |
| ~6.0 | [knowall-ai/turbo-whisper](https://github.com/knowall-ai/turbo-whisper) | 72 | ✅ MIT | Python | Linux | faster-whisper, cloud | SuperWhisper-like voice dictation for Linux with waveform UI |
| ~6.0 | [Andsu-dev/speech.md](https://github.com/Andsu-dev/speech.md) | 66 | ✅ MIT | Swift (native) | macOS | Apple Speech, cloud | On-device voice transcription for macOS. Dictation, meetings and audio files, nothing leaves your Mac. |
| ~6.0 | [T0mSIlver/localvoxtral](https://github.com/T0mSIlver/localvoxtral) | 66 | ✅ MIT | Swift (native) | macOS | WhisperKit, Parakeet, MLX, Apple Speech, …, cloud | Talk to your coding agents by voice. Realtime, fully local macOS dictation that streams words as you speak an… |
| ~6.0 | [Xingxun7777/Aria](https://github.com/Xingxun7777/Aria) | 64 | ✅ Apache-2.0 | Python | Windows | faster-whisper, sherpa-onnx, SenseVoice/FunASR, Qwen-ASR, cloud | Windows 本地离线语音输入法：按一下反引号说话就出字，识别全程在本机（Qwen3-ASR，无显卡可用，NVIDIA GPU 可加速）；说错了喊一声「小助手」直接改；热词纠错、屏幕上下文、可选 AI 润色。Loca… |
| ~6.0 | [silverfoxy/decktation](https://github.com/silverfoxy/decktation) | 63 | ✅ MIT | Python | not stated | whisper.cpp, faster-whisper, Parakeet, cloud | Decktation: Push-to-Talk Dictation for Steam Deck |
| ~6.0 | [EthanYoQ/whisper-input](https://github.com/EthanYoQ/whisper-input) | 55 | ✅ Apache-2.0 | Tauri (Rust + React) | Windows | sherpa-onnx, SenseVoice/FunASR, Qwen-ASR, cloud | 中文 AI 语音输入工具：按快捷键说话，在任意应用把口述变成去口头语、可分段和结构化的文字；支持用户词典、中文转英文和自选 ASR/LLM。 |
| ~6.0 | [wpbryant/xhisper-local](https://github.com/wpbryant/xhisper-local) | 52 | ✅ MIT | C | Linux | faster-whisper, Parakeet | Local AI voice dictation in Linux. Fast, fully local, very smart. |
| ~6.0 | [vlr-code/dictly](https://github.com/vlr-code/dictly) | 50 | ✅ MIT | Swift (native) | macOS | WhisperKit, MLX | On-device speech-to-text for macOS. Hold a hotkey → Whisper transcribes locally via CoreML → text auto-pastes… |
| ~5.5 | [joe223/AriaType](https://github.com/joe223/AriaType) | 95 | ⚠️ AGPL-3.0 | Tauri (Rust + React) | not stated | whisper.cpp, sherpa-onnx, SenseVoice/FunASR, Qwen-ASR, cloud | Voice-driven writing, input, and cross-app work for your desktop. |
| ~5.5 | [vorojar/VoiceSnap](https://github.com/vorojar/VoiceSnap) | 93 | ✅ MIT | Wails (Go + web) | not stated | sherpa-onnx, SenseVoice/FunASR | Open-source offline voice dictation — a free alternative to Typeless. 100% local, zero internet, ideal for ai… |
| ~5.5 | [SidUParis/openVoiceInput_linux](https://github.com/SidUParis/openVoiceInput_linux) | 86 | ⚠️ GPL-3.0 | Python | Linux | Qwen-ASR, cloud | Linux 原生自适应语音输入：IBus 光标内实时出字、术语纠错与用户自有训练数据。 |
| ~5.5 | [sypsyp97/light-whisper](https://github.com/sypsyp97/light-whisper) | 78 | ⚠️ GPL-3.0 | Tauri (Rust + React) | Windows | whisper.cpp, faster-whisper, SenseVoice/FunASR, Qwen-ASR, cloud | A better open-source alternative to Typeless |
| ~5.5 | [rcspam/dictee](https://github.com/rcspam/dictee) | 73 | ⚠️ GPL-3.0 | Python | Linux | whisper.cpp, faster-whisper, Parakeet, sherpa-onnx, …, cloud | Push-to-talk voice dictation for Linux. 100% local, multilingual (25+ languages), with speaker diarization. Q… |
| ~5.5 | [codedpool/bulbul](https://github.com/codedpool/bulbul) | 71 | ⚠️ GPL-3.0 | Tauri (Rust + React) | macOS, Windows, Linux, Android | sherpa-onnx, cloud | Free, open-source voice dictation for Windows, macOS, Linux & Android — hold a hotkey, speak, and cleaned-up… |
| ~5.5 | [whoamihappyhacking/just-talk-go](https://github.com/whoamihappyhacking/just-talk-go) | 68 | ⚠️ GPL-3.0 | Go | not stated |  | Just Talk 是一个面向桌面环境的语音输入工具。它通过全局快捷键录音，把语音识别结果复制到剪贴板，或直接上屏到当前输入框，适合写代码、聊天、记笔记和处理长文本输入。 |
| ~5.5 | [lmacan1/talktype](https://github.com/lmacan1/talktype) | 60 | ✅ MIT | Python | Linux | faster-whisper, cloud | Push-to-talk voice typing for your terminal. Local Whisper, cross-platform. |
| ~5.5 | [vimalinx/VibeMouse](https://github.com/vimalinx/VibeMouse) | 59 | ✅ Apache-2.0 | Python | Linux | SenseVoice/FunASR | Mouse-side-button voice input for VibeCoding on Linux. |
| ~5.5 | [streichsbaer/openscribe](https://github.com/streichsbaer/openscribe) | 54 | ✅ MIT | Swift (native) | macOS | whisper.cpp, Parakeet, FluidAudio, MLX, …, cloud | Native macOS menubar dictation app |
| ~5.5 | [xuiltul/voice-input](https://github.com/xuiltul/voice-input) | 53 | ✅ MIT | Python | macOS | faster-whisper | Local voice input with screen-aware context. Push-to-talk → Whisper → LLM refinement, all on your own GPU. |
| ~5.5 | [guchang233/VOICE2TYPE](https://github.com/guchang233/VOICE2TYPE) | 52 | ✅ MIT | Tauri (Rust + web) | Windows | whisper.cpp, SenseVoice/FunASR, Qwen-ASR, cloud | 语音输入与实时字幕工具，支持云端API和本地离线模型。基于Rust+Tauri 2.0构建。 |
| ~5.5 | [every-app/open-scribe](https://github.com/every-app/open-scribe) | 50 | ✅ MIT | TypeScript | macOS |  | Open source alternative to Wispr Flow and Granola |
| ~5.5 | [lxe/yapyap](https://github.com/lxe/yapyap) | 50 | ✅ MIT | Python | Linux | whisper.cpp | fast and simple push to talk dictation |
| ~5.0 | [zachswift615/speak2](https://github.com/zachswift615/speak2) | 93 | ⛔ none | Swift (native) | macOS | WhisperKit, Parakeet, FluidAudio, MLX, cloud | Local Voice Dictation for MacOS |
| ~5.0 | [oddlama/whisper-overlay](https://github.com/oddlama/whisper-overlay) | 92 | ✅ MIT | Rust | Linux | faster-whisper | A wayland overlay providing speech-to-text functionality for any application via a global push-to-talk hotkey |
| ~5.0 | [cjams/whispertux](https://github.com/cjams/whispertux) | 77 | ✅ MIT | Python | Linux | whisper.cpp | Simple GUI around whisper.cpp for voice-to-text on Linux |
| ~5.0 | [mgsgde/whisper-shortcut](https://github.com/mgsgde/whisper-shortcut) | 76 | ⚠️ AGPL-3.0 | Swift (native) | macOS | whisper.cpp, WhisperKit, faster-whisper, Parakeet, …, cloud | Voice-first macOS menu bar app: dictate, voice-edit clipboard, read aloud, AI chat with Google/Trello tools,… |
| ~5.0 | [pengling9405/miaoyu](https://github.com/pengling9405/miaoyu) | 71 | ✅ Apache-2.0 | Tauri (Rust + React) | macOS, Windows, Linux | sherpa-onnx, SenseVoice/FunASR | 妙语 - 智能语音输入，妙语亦可生花。 |
| ~5.0 | [aviaryan/Very-Fast-Dictation](https://github.com/aviaryan/Very-Fast-Dictation) | 70 | ✅ MIT | Python | macOS | Parakeet, MLX | Instant dictation app for Mac |
| ~5.0 | [VocaHQ/vocawin](https://github.com/VocaHQ/vocawin) | 64 | ⚠️ AGPL-3.0 | Tauri (Rust + web) | Windows | whisper.cpp, Parakeet, transcribe-rs, Moonshine, … | Open-source, on-device voice-to-text for Windows. Beta. Hold a hotkey, speak, text appears. Local Whisper and… |
| ~5.0 | [SvReenen/Deskdrop](https://github.com/SvReenen/Deskdrop) | 61 | ⚠️ GPL-3.0 | Kotlin (Android) | Android | whisper.cpp, faster-whisper, Whisper (Python), cloud | Android keyboard with local AI (Ollama, Whisper, MCP) or cloud (Gemini, Groq, OpenAI) |
| ~5.0 | [Mohamad-Hussein/speech-assistant](https://github.com/Mohamad-Hussein/speech-assistant) | 58 | ✅ MIT | Python | Windows, Linux |  | Desktop application for Linux and Windows that utilizes distil-whisper models from HuggingFace, to enable rea… |
| ~5.0 | [watzon/sayso](https://github.com/watzon/sayso) | 56 | ⚠️ GPL-3.0 | Go | macOS, Windows, Linux | whisper.cpp, WhisperKit, faster-whisper, Parakeet, …, cloud | Dictation that runs on your own computer. Press a key, speak, and the text lands in the app you are using. Fr… |
| ~5.0 | [VocaHQ/vocaphone](https://github.com/VocaHQ/vocaphone) | 54 | ⚠️ AGPL-3.0 | Swift (native) | iOS, Android | whisper.cpp, WhisperKit, faster-whisper, Parakeet, …, cloud | On-device voice dictation for iPhone and Android. Optional self-hosted VocaGateway. Android 13+ beta, iOS 17+… |
| ~4.5 | [prasanjit101/whishpy](https://github.com/prasanjit101/whishpy) | 98 | ✅ MIT | Python | macOS | cloud | A free and open-source Wispr flow Alternative |
| ~4.5 | [dengxuezhao/TypeFree](https://github.com/dengxuezhao/TypeFree) | 80 | ⚠️ GPL-3.0 | Kotlin (Android) | Android | whisper.cpp, sherpa-onnx, Moonshine, SenseVoice/FunASR, …, cloud | Android 原生「AI 语音 + librime 码表/拼音全键盘」双引擎输入法与全局悬浮胶囊 \| Native Kotlin + Compose BYOK AI Voice & Rime Keyboard |
| ~4.5 | [dynamiccreator/whisper-typer-tool](https://github.com/dynamiccreator/whisper-typer-tool) | 68 | ✅ MIT | Python | Linux |  | This is a python script using whisper to type with your voice |
| ~4.5 | [alphacep/vosk-android-service](https://github.com/alphacep/vosk-android-service) | 63 | ✅ Apache-2.0 | Java (Android) | Android | Vosk | Offline voice typing for Android |
| ~4.5 | [aviaryan/voice-writing-electron](https://github.com/aviaryan/voice-writing-electron) | 60 | ✅ Apache-2.0 | Electron | not stated | cloud | A real-time, instant dictation desktop application built on Electron that uses Whisper and GROQ under the hood |
| ~4.5 | [MichaelMcCulloch/WhisperVoiceKeyboard](https://github.com/MichaelMcCulloch/WhisperVoiceKeyboard) | 52 | ✅ MIT | Rust | Android | whisper.cpp | A voice to text keyboard based on OpenAI Whisper Model. |
| ~4.0 | [Zenitshi/Axo](https://github.com/Zenitshi/Axo) | 78 | ⛔ none | Python | not stated | Parakeet, cloud | Axo: Voice Dictation https://x.com/Zenitshi |
| ~4.0 | [kavehtehrani/speech2text-extension](https://github.com/kavehtehrani/speech2text-extension) | 77 | ⚠️ GPL-3.0 | JavaScript | Linux | Whisper (Python) | GNOME Speech2Text - shell extension for speech to text (dictation) using OpenAI's automated speech recognitio… |
| ~4.0 | [Gamezxz/WhisperApp](https://github.com/Gamezxz/WhisperApp) | 58 | ⛔ none | C# / .NET | macOS | whisper.cpp, cloud | macOS menu-bar speech-to-text dictation — multi-provider STT (ElevenLabs/OpenAI/Groq/whisper.cpp) + AI text c… |
| ~3.5 | [WhiteSmoogy/audiov](https://github.com/WhiteSmoogy/audiov) | 53 | ⛔ none | Rust | Linux | whisper.cpp, cloud | audiov is a speech-to-text, voice-typing, dictation software for linux distributions. |
| ~3.0 | [robotLiberator/zhanlong](https://github.com/robotLiberator/zhanlong) | 52 | ⛔ none | Python | not stated | sherpa-onnx | 语音输入转键盘输入无障碍开发公益项目，旨在做好语音输入的实时性来满足游戏输入等场景 |

## The long tail

[`all-candidates.csv`](all-candidates.csv) lists all 2,232 relevant repositories with stars, license,
language, last push and tier. 564 have 10 or more stars. Most of the rest are small personal projects that
wrap the same few engines, and several are forks or rebrands of Handy.

## Excluded on purpose

- **Closed-source products**: Wispr Flow itself, Superwhisper, Typeless, Aqua Voice, Willow Voice, and others.
- **Wrappers around the closed apps**, for example an unofficial Linux port of Wispr Flow and helper scripts for Superwhisper.
- **Open in name only.** These are in the tables because they show up in every list, but note what is missing:
  - Ghost Pepper (3.2k stars) shows an MIT badge in its README but has no LICENSE file.
  - Diction's iOS keyboard is closed; only the server is published.
  - FluidVoice's local cleanup-model runtime, TypeWhisper's premium modules, BiBi Keyboard's Pro features and
    the backends of OpenWhispr, Voquill and opentypeless are not in their repos.
  - yetone/voice-input-src and a few "releases" repos contain documentation or binaries but no source.
- **Speech engines, model repos, meeting recorders, subtitle tools, voice assistants and phone-as-microphone bridges.**

## Building blocks

Libraries and models these apps are built from. Counts are the number of the 228 rated projects whose
code or build files reference each one.

| Engine or model | Rated projects using it | License | Notes |
| --- | ---: | --- | --- |
| NVIDIA Parakeet (model) | 106 | weights CC-BY-4.0 | High-accuracy models; run through sherpa-onnx, FluidAudio, MLX or transcribe-rs |
| whisper.cpp | 86 | MIT | C/C++ Whisper runtime; Metal, CUDA, Vulkan |
| Qwen3-ASR | 72 | Apache-2.0 | Open ASR model series from the Qwen team |
| SenseVoice / FunASR | 71 | code MIT, model license separate | Strong for Chinese |
| sherpa-onnx | 60 | Apache-2.0 | ONNX runtime for many speech models on every platform, including mobile |
| MLX (mlx-whisper, parakeet-mlx) | 50 | MIT / Apache-2.0 | Apple silicon only |
| faster-whisper | 48 | MIT | CTranslate2 Whisper; the usual choice in Python apps |
| Apple Speech framework | 43 | OS framework | No model download; newest APIs need recent macOS/iOS |
| FluidAudio | 39 | Apache-2.0 | CoreML speech models (Parakeet and others) for Swift apps |
| WhisperKit | 38 | see repo | Swift package for Whisper on Apple silicon |
| Moonshine | 29 | custom terms | Very low latency, small models |
| Vosk | 12 | Apache-2.0 | Lightweight offline recognition for small devices |
| transcribe-rs / transcribe-cpp | 11 | MIT | Rust wrapper used by Handy and its forks |

Other reusable pieces: Silero VAD (MIT) for voice activity detection, `cpal` (Apache-2.0) for Rust audio I/O,
`enigo` (MIT) and `rdev` (MIT) for Rust key simulation and listening, Sparkle for macOS updates,
`KeyboardShortcuts` (MIT) for macOS hotkeys, Tauri (Apache-2.0 / MIT) as the cross-platform shell.

**Model weights have their own licenses, separate from the code.** Examples found in the teardowns: NVIDIA
Parakeet is CC-BY-4.0 (attribution required), Kroko models are CC-BY-SA, SenseVoice uses the FunASR model
license, Moonshine's repository has custom license terms, and the TEN VAD bundled by BiBi Keyboard forbids
competing with its vendor. Check each model card before shipping a model inside a paid app.

## What this means for a $10 lifetime product

These are recommendations drawn from the survey. The decisions are yours.

1. **Run speech recognition on the device.** A one-time $10 cannot fund per-minute cloud inference for the
   life of a customer. Every project here that hosts inference either meters it (OpenWhispr's 2,000 words per
   week, DictateKeyboard's prepaid minutes, Voquill's daily limit) or charges a subscription (Wispr Flow is
   $12–15 per month). Most of the top projects already ship local Whisper or Parakeet models.
   Offer "bring your own API key" for people who want cloud models.
2. **AI cleanup is the unsolved part offline.** Speech-to-text is a commodity across these projects. Good
   cleanup with no cloud is not: most projects send the transcript to a cloud LLM with the user's key, and the
   strongest local attempts are closed (FluidVoice), tied to Apple hardware (Yap, Dictus), or early (Muesli's
   fine-tunes, Umless). A small bundled cleanup model that works out of the box would be a real difference.
3. **The free competition is strong, so sell finish, not features.** Handy has 40k stars and costs nothing.
   What the free projects mostly lack is the combination: signed installers and auto-update on Windows as well
   as macOS, zero-setup onboarding, automatic per-app formatting, voice editing of a selection, snippets.
   The polished native apps are macOS-only and GPL.
4. **$10 is below every one-time price found.** VoiceInk charges $25–49, Dictus lists €149.99 for lifetime, and a
   Wispr Flow year is $144. Low price helps volume, but "lifetime" means supporting every buyer on every OS
   update forever. The others limit that with per-device activation counts.
5. **Fastest legal path.** Start from MIT code and keep the notices: Handy's core (hotkeys, capture, isolated
   inference, paste, updater), then add the AI layer using Amical's formatter and context helpers, FreeFlow's
   and Blurt's prompts and guards, opentypeless's app detection, and OpenWhispr's snippets and selection editing.
   If the product is macOS-first and native, Blurt, FreeFlow, Yap and Muesli are all MIT Swift.
   Check the licenses of dependencies that live outside each repo (for example Handy's `handy-keys`,
   `handy-recorder` and `transcribe-cpp` crates) before lifting code that needs them.
6. **Things not to copy.** No code from ⚠️ or ⛔ projects. No product names or trademarks: TypeWhisper has an
   explicit trademark policy, and "Wispr" and "Flow" belong to Wispr.

## Sources

Primary sources are the repositories themselves, at the commits in `references/manifest.tsv`, and the GitHub
search API for stars, licenses and dates. Secondary sources used for prices and cross-checking:

- [primaprashant/awesome-voice-typing](https://github.com/primaprashant/awesome-voice-typing), curated directory used as a cross-check
- [Wispr Flow pricing page](https://wisprflow.ai/pricing) and [eesel.ai's pricing summary](https://www.eesel.ai/blog/wispr-flow-pricing), for Wispr Flow's price and free-tier cap
- [tryvoiceink.com](https://tryvoiceink.com/) and [getvoibe.com's VoiceInk pricing page](https://www.getvoibe.com/resources/voiceink-pricing/), for VoiceInk's prices
- [openalternative.co](https://openalternative.co/alternatives/wisprflow), [AssemblyAI's roundup](https://www.assemblyai.com/blog/best-wispr-flow-alternatives) and [StackPicks](https://stackpicks.dev/blog/open-source-wispr-flow-alternative-2026), used only to check that no well-known project was missed
