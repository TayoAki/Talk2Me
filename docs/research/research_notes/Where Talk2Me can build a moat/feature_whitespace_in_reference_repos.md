# Feature whitespace in the 228 reference repos: what is common, what is rare, and how fast it spreads

Research date: 28 November 2026. Scope: the 228 open-source dictation apps cloned under `references/repos/`
(listed in [`references/manifest.tsv`](../../../../references/manifest.tsv)), their git history, and Talk2Me's own
code. This builds on the earlier survey ([wispr-flow-alternatives.md](../../wispr-flow-alternatives.md)) and the 27
teardowns in [`teardowns/`](../../teardowns/); it does not redo their ratings.

Link conventions: reference-repo evidence links to GitHub at the exact commit pinned in `manifest.tsv`
(`/blob/<commit>/<path>`); git-history links point to the file's commit history at that commit
(`/commits/<commit>/<path>`); Talk2Me and earlier research files are linked relative to this note.

## Q1. How many of the cloned repos implement each feature, and which are the strongest examples?

### Takeaway
Almost every feature Talk2Me's README sells as "what makes it different" is already in the code of at least 15
of the 228 repos, usually including a well-starred MIT or Apache project. App-aware formatting is in 45 repos
(20%), an on-device LLM runtime in 82 (36%), a translation mode in 64 (28%), learning from corrections in 50
(22%), snippets in 36 (16%) and Wayland typing in 55 to 64 (about 25%). The only features below 10% are wake
word (5%), read-back TTS (about 6%), dedicated LLM output guards (7%; about 9% with teardown-verified ones),
document templates (5%), MCP (10%), plugin marketplaces (about 3%) and cleanup eval harnesses (about 11%). None
of the 228 repos checks a translation's meaning by back-translating it.

### Cited Findings

**Method and corpus**
- All 228 clones are shallow (`git rev-parse --is-shallow-repository` returned `true` for 228 of 228; each has
  1 commit). Source files only (rs, swift, ts, tsx, js, py, kt, java, cs, go, c/cpp/h, m/mm, dart, svelte, vue),
  excluding `node_modules`, `vendor`, `third_party`, `build`, `dist`, `target`, `Pods`, `external`, `deps`,
  vendored `whisper.cpp`/`llama.cpp`/`ggml`/`sherpa-onnx` trees, minified bundles, locales and files over 1 MB:
  82,476 files, 914 MB — [references/manifest.tsv](../../../../references/manifest.tsv)
- Counts come from ripgrep: first a broad pattern per feature, then a stricter pattern that requires identifiers
  used in implementations (for example `CleanupGuard`, `SnippetStore`, `TranslationSession`, `wake_word`), with
  test, doc, fixture and locale paths excluded and a minimum number of matching lines per repo. About 40 repos
  were then checked by reading the matched files. Treat every count as ±20%: it shows the feature is in the
  code, not that it works well — [references/manifest.tsv](../../../../references/manifest.tsv)

**Evidence table** (n = 228 repos; "permissive" = MIT/Apache/ISC/BSD after reading each LICENSE file)

| # | Feature | Repos with a real implementation | Permissive among them | Broad signal | Strongest examples (stars, licence) |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | App-aware / active-window formatting | 45 (20%); about 15 with built-in app categories, the rest user rules | 27 | 164 read the active window | VoiceInk (7.2k, GPL), TypeWhisper (1.9k, GPL), opentypeless (705, MIT), Amical (1.7k, MIT), VoiceTypr (748, AGPL), OpenLess (4.2k, AGPL), OpenWhispr (12.3k, MIT), Kaze (MIT), whispaste (MIT) |
| 2 | On-device LLM cleanup (llama.cpp, MLX-LM, Apple Foundation Models) | 82 (36%): llama.cpp 48, Apple FM 34, MLX-LM 26 | 59 | — | OpenWhispr bundles `llama-server` for macOS, Windows and Linux (MIT); TypeWhisper (llama.cpp, MLX, LLamaSharp); Muesli (MIT); Talvio (MIT, Handy-derived); Handy (Apple Intelligence) |
| 2b | Ollama / LM Studio | 87 (38%) | 54 | — | Handy, OpenWhispr, VoiceInk, CapsWriter |
| 2c | Cloud-only LLM (cloud endpoints, no local path) | about 40 | — | 131 call a cloud LLM API | FreeFlow, Blurt, opentypeless |
| 3 | Translation mode beyond Whisper's translate task | 64 (28%) | 41 | 124 | OpenWhispr, OpenLess, opentypeless, TypeWhisper, type4me, DictateKeyboard, dictus; offline MT engines in only 8 (Apple Translation in 7, LibreTranslate/Argos in 1) |
| 3b | Back-translation or meaning check of a translation | 0 | — | 19 mention it | TypeWhisper pivots through English and rejects echoes, which is not a meaning check; VoxtMini has a must/must-not term check in its eval harness |
| 4a | Prompts, modes or workflows bound to their own hotkey | 37 (16%) | 17 | 82 | FluidVoice, OpenLess, opentypeless (translation shortcut), TypeWhisper-win, murmure |
| 4b | Voice-to-document / meeting / email templates | 12 (5%) | 8 | 64 | Muesli, murmur, HoldSpeak, VivaDicta, TypeWhisper-win (mostly meeting notes) |
| 5 | Wake word | 11 (5%) | 9 | 28 | murmure (AGPL), OpenLess (wake and finish phrases), OpenWhispr (assistant wake name), HoldSpeak, agent-cli, voxtype |
| 6 | Voice correction commands ("scratch that", "delete last word") | about 15 deterministic; 65 with the phrases at all (most are LLM prompt text) | — | 69 | yazses, voxscribe, murmur, vocamac, vocalinux, megaphone, voxtype, Umless |
| 7 | Read-back / TTS of dictated text | about 14 (6%) | — | 29 use a TTS engine | Blurt (read-aloud key), Talkify, voxscribe, TypeWhisper (TTS plugin), pindrop, Talvio/SpeakoFlow |
| 8 | Learning from user corrections | 50 (22%) | 29 | 67 | VoiceInk AutoLearn, OpenWhispr, TypeWhisper (mac and win), FluidVoice, Amical, Muesli, OpenLess |
| 9 | Output guard that rejects an answered or rewritten reply | 15 (7%) with a dedicated guard module, plus 6 more verified in teardowns | 12 | 92 fall back to the raw text in some way | hex `CleanupGuard.swift` (MIT), VoiceTypr `output_guard.rs` (AGPL), Jot (Apache), DictateKeyboard (Apache), dictus (MIT), FreeFlow, Muesli, Diction |
| 10 | Snippets / voice text expansion | 36 (16%) | 23 | 117 | OpenWhispr, TypeWhisper, FreeFlow, Amical, type4me, EnviousWispr, VoiceTypr |
| 11 | Linux Wayland text input | 64 (28%) name a Wayland typing tool; 32 have 3 or more backends | 38 of 55 strict | 81 | Handy (6 backends, which Talk2Me inherits), voxtype, hex (RemoteDesktop portal), voltip (8 backends) |
| 12 | Windows / Linux support at all | Windows 91 (40%), Linux 72 (32%), all three desktops 42 (18%); macOS-only 62 (27%); mobile-only 19 | — | — | All three desktops: Handy, OpenWhispr, hex, OpenLess, murmure, Voquill, opentypeless |
| 13a | MCP server or client | 23 (10%) | 13 | 30 | hex, TypeWhisper, OpenLess, VoxtMini, pindrop, voltip |
| 13b | Plugin system or marketplace | about 7 (3%) | — | 36 | TypeWhisper (plugin SDK, Windows marketplace), OpenLess (style-pack marketplace), HoldSpeak, freestyle |
| 13c | Import/export of dictionary, prompts, snippets or modes | 72 (32%) | 40 | 132 | TypeWhisper imports Wispr Flow data; opentypeless, VoiceInk, EnviousWispr, whispaste |
| 14 | Eval harness or test set for cleanup quality | about 26 (11%) | — | 84 (mostly speech-recognition word error rate) | Blurt (MIT), VoiceTypr (AGPL), openquack (MIT), EnviousWispr, dictus, Jot, natter, VoxtMini, hex |
| 15 | Licence keys, paywalls or paid tiers inside an open repo | about 25 real (38 with signals) | 20 of 38 | 69 | VoiceInk (Polar), TypeWhisper (Polar and StoreKit), VoiceTypr, Glimpse, speaktype (MIT), murmur (MIT), dictus, BiBi, OpenWhispr (RevenueCat) |

**1. App-aware formatting: evidence**
- VoiceInk keys "modes" on app bundle ID or URL — [VoiceInk ModeConfig.swift](https://github.com/Beingpax/VoiceInk/blob/66c14a2a548a/VoiceInk/Features/Modes/State/ModeConfig.swift)
- TypeWhisper (mac and Windows) has an app formatter keyed on bundle ID or URL — [AppFormatterService.swift](https://github.com/TypeWhisper/typewhisper-mac/blob/c739ed27b7fe/TypeWhisper/Services/AppFormatterService.swift), [AppFormatterService.cs](https://github.com/TypeWhisper/typewhisper-win/blob/3092550bb669/src/TypeWhisper.Core/Services/AppFormatterService.cs)
- opentypeless: app-family detection feeding a context policy (MIT) — [context_policy.rs](https://github.com/tover0314-w/opentypeless/blob/f5ad60298f53/src-tauri/src/llm/context_policy.rs)
- Amical: formatter prompt with `detectApplicationType` (MIT) — [formatter-prompt.ts](https://github.com/amicalhq/amical/blob/c824e71afb2e/apps/desktop/src/pipeline/providers/formatting/formatter-prompt.ts)
- VoiceTypr: app-category table — [app_category.rs](https://github.com/ideaplexa/voicetypr/blob/f86e571df5bd/src-tauri/src/writing/app_category.rs)
- OpenLess: app style routing — [app_style_routing.rs](https://github.com/Open-Less/openless/blob/2d11fb1e705e/openless-all/app/crates/openless-core/src/app_style_routing.rs)
- OpenWhispr: tone per app category (MIT) — [toneStyle.ts](https://github.com/OpenWhispr/openwhispr/blob/6d4a7d367990/src/config/toneStyle.ts)
- phonon's app-category list says it follows "Wispr Flow 1.6's `app-category-constants`", so the leader's taxonomy is already being copied — [phonon app_context.rs](https://github.com/Infatoshi/phonon/blob/aaa57e673a7e/crates/phonon-core/src/app_context.rs)
- More MIT examples: [Kaze AppStyles.swift](https://github.com/fayazara/Kaze/blob/1a76ab51ea56/Kaze/Formatting/AppStyles.swift), [whispaste app_profile_resolver.dart](https://github.com/whispaste/whispaste/blob/1de4c0c9147d/lib/services/app_profiles/app_profile_resolver.dart), [dicta app_categorization.rs](https://github.com/nitintf/dicta/blob/f197b8325169/src-tauri/src/utils/app_categorization.rs), [Jot PromptV1.swift (bundle-id → tone map)](https://github.com/google-gemini/jot-gemini-transcribe-macOS/blob/8f2d7a44d533/JotCore/Sources/FormattingPipeline/PromptV1.swift)
- Talk2Me's version classifies the frontmost app into email, work chat, personal chat, AI chat, code, terminal and document, with per-category styles — [style.rs](../../../../app/src-tauri/crates/talk2me-core/src/style.rs), [README](../../../../README.md)

**2. Local LLM cleanup: evidence**
- OpenWhispr resolves a bundled `llama-server-<platform>-<arch>` binary on `win32`, `darwin` and `linux` — [llamaServer.js](https://github.com/OpenWhispr/openwhispr/blob/6d4a7d367990/src/helpers/llamaServer.js)
- Other llama.cpp runtimes: [Talvio local_llm.rs](https://github.com/ishangautam7/Talvio/blob/57cadf01c30f/src-tauri/src/managers/local_llm.rs) (MIT, Handy-derived), [HoldSpeak runtime_llama_cpp.py](https://github.com/karolswdev/HoldSpeak/blob/72e9f40b4700/holdspeak/plugins/dictation/runtime_llama_cpp.py) (Apache), [AriaType ensure-llama-server-runtime.mjs](https://github.com/joe223/AriaType/blob/ff5e40ab0c2a/scripts/ensure-llama-server-runtime.mjs) (AGPL)
- TypeWhisper's LLM providers include llama.cpp, local MLX and Apple Foundation Models on Mac, and LLamaSharp on Windows — [TypeWhisper mac teardown](../../teardowns/TypeWhisper__typewhisper-mac.md), [TypeWhisper win teardown](../../teardowns/TypeWhisper__typewhisper-win.md)
- Muesli runs local GGUF or MLX cleanup models, including its own fine-tunes; FluidVoice's local model runtime is closed — [Muesli teardown](../../teardowns/Muesli-HQ__muesli.md), [FluidVoice teardown](../../teardowns/altic-dev__FluidVoice.md)
- Talk2Me ships `llama-server` as a Tauri sidecar and downloads a pinned model on request — [local_ai.rs](../../../../app/src-tauri/src/local_ai.rs)

**3. Translation: evidence**
- TypeWhisper translates offline with Apple's Translation framework, pivoting source → English → target. It
  rejects a leg that "echoed the English intermediate unchanged". That checks whether anything was translated,
  not whether the meaning survived — [TranslationService.swift](https://github.com/TypeWhisper/typewhisper-mac/blob/c739ed27b7fe/TypeWhisper/Services/TranslationService.swift)
- hex's translation runs only in its iOS app (Apple `TranslationSession`) — [TranslationSessionHost.swift](https://github.com/anomalyco/hex/blob/f5819f4c4cad/ios/HEXMobile/TranslationSessionHost.swift)
- dictee (Linux, GPL) uses LibreTranslate/Argos — [dictee-setup.py](https://github.com/rcspam/dictee/blob/14abcb3fa7e7/dictee-setup.py)
- VoxtMini checks translations with must/must-not terms inside an eval harness — [internal/eval/clean.go](https://github.com/hehehai/VoxtMini/blob/40ae40f75837/internal/eval/clean.go)
- Talk2Me-specific code has no translation mode yet: one match for "translat" across `smart.rs`, `local_ai.rs` and `talk2me-core`, and it is an example sentence inside a prompt — [prompt.rs](../../../../app/src-tauri/crates/talk2me-core/src/prompt.rs)
- The earlier smoke test found Qwen3 4B produced sendable English for 9 of 12 messages; the 1.5B model reversed "don't cancel the demo" and invented dates — [translation-smoke-test.md](../../positioning/translation-smoke-test.md), [positioning.md](../../positioning.md)

**5 to 7. Hands-free, correction commands, read-back: evidence**
- Wake word: [murmure wake_word.rs](https://github.com/Kieirra/murmure/blob/5f3ff050314f/src-tauri/src/wake_word/wake_word.rs); OpenLess has wake and finish phrases in `voice_activation.rs` — [OpenLess teardown](../../teardowns/Open-Less__openless.md); send phrases: [localvoxtral SendTriggerPhrases.swift](https://github.com/T0mSIlver/localvoxtral/blob/f6cbcf2dff8f/Sources/localvoxtralCore/SendTriggerPhrases.swift)
- Deterministic correction commands: [murmur SelfCorrectionResolver.swift](https://github.com/janisbelozerovs-dev/murmur/blob/b7edfb8b64bb/Sources/Murmur/SelfCorrectionResolver.swift), [vocamac ChangeOfMindResolver.swift](https://github.com/VocaHQ/vocamac/blob/f91434916c4a/Sources/VocaMac/Services/ChangeOfMindResolver.swift), [voxscribe VoiceCommands.kt](https://github.com/ahmedhmam1994/voxscribe-ai-voice-dictation/blob/dec788748d76/android/voxscribe_app/android/app/src/main/kotlin/com/voxscribe/android/VoiceCommands.kt), [megaphone ScratchCommandMatcher.swift](https://github.com/Kuberwastaken/megaphone/blob/5a9136b3ac8c/Sources/ScratchCommandMatcher.swift), [voxtype restarts.rs](https://github.com/peteonrails/voxtype/blob/4d26c1f40a71/src/text/restarts.rs), [vocalinux command_processor.py](https://github.com/VocaHQ/vocalinux/blob/6cf174edfafa/src/vocalinux/speech_recognition/command_processor.py)
- Prompt-only "scratch that" handling (the LLM is told to apply it) in Muesli, Yap, OpenWhispr and Tambourine — [Muesli teardown](../../teardowns/Muesli-HQ__muesli.md), [Yap teardown](../../teardowns/FrigadeHQ__yap.md), [OpenWhispr teardown](../../teardowns/OpenWhispr__openwhispr.md)
- Read-back: Blurt has per-key actions including "read aloud" — [ReadAloudSection.swift](https://github.com/AssemblyAI/blurt/blob/9101725822d2/App/Blurt/Blurt/Wizard/ReadAloudSection.swift), [Blurt teardown](../../teardowns/AssemblyAI__blurt.md); also [Talkify ReadAloudController.swift](https://github.com/tornikegomareli/Talkify/blob/6c2f7c6dc2e2/Talkify/ReadAloud/ReadAloudController.swift), [voxscribe ReadAloud.kt](https://github.com/ahmedhmam1994/voxscribe-ai-voice-dictation/blob/dec788748d76/android/voxscribe_app/android/app/src/main/kotlin/com/voxscribe/android/ReadAloud.kt), [Talvio tts.rs (Kokoro and others)](https://github.com/ishangautam7/Talvio/blob/57cadf01c30f/src-tauri/src/tts.rs)

**8 to 10. Learning, guards, snippets: evidence**
- Learning from corrections: [VoiceInk AutoLearnService.swift](https://github.com/Beingpax/VoiceInk/blob/66c14a2a548a/VoiceInk/Features/Dictionary/AutoLearn/AutoLearnService.swift), [OpenWhispr correctionLearner.js](https://github.com/OpenWhispr/openwhispr/blob/6d4a7d367990/src/utils/correctionLearner.js), [TypeWhisper TargetAppCorrectionLearningService.swift](https://github.com/TypeWhisper/typewhisper-mac/blob/c739ed27b7fe/TypeWhisper/Services/TargetAppCorrectionLearningService.swift), [FluidVoice AutomaticDictionaryCorrectionTracker.swift](https://github.com/altic-dev/FluidVoice/blob/19a6cc29ee77/Sources/Fluid/Services/AutomaticDictionaryCorrectionTracker.swift)
- Output guards: [hex CleanupGuard.swift](https://github.com/anomalyco/hex/blob/f5819f4c4cad/ios/HEXShared/Formatting/CleanupGuard.swift) (MIT), [VoiceTypr output_guard.rs](https://github.com/ideaplexa/voicetypr/blob/f86e571df5bd/src-tauri/src/ai/output_guard.rs) (AGPL), [DictateKeyboard CleanupGuard.kt](https://github.com/DevEmperor/DictateKeyboard/blob/237a8ccd181a/lib/dictate-core/src/main/kotlin/dev/patrickgold/florisboard/dictate/provider/CleanupGuard.kt) (Apache), [dictus PolishAcceptanceContract.swift](https://github.com/getdictus/dictus-ios/blob/af8019795c87/DictusCore/Sources/DictusCore/Polish/PolishAcceptanceContract.swift) (MIT), [aidictation TranscriptionCleanupGuard.swift](https://github.com/writingmate/aidictation/blob/6417f5aed7a4/Whishpermate/WhisperMateShared/Networking/TranscriptionCleanupGuard.swift) (MIT)
- Jot's guard rejects outputs outside 0.20–1.60× the raw length; its test rejects "Here is the cleaned text: …" — [ValidationGate.swift](https://github.com/google-gemini/jot-gemini-transcribe-macOS/blob/8f2d7a44d533/JotCore/Sources/FormattingPipeline/ValidationGate.swift)
- Teardown-verified guards: FreeFlow ("model answered instead of cleaning"), Muesli (falls back to the raw transcript), Diction (75% word retention), Yap (word-overlap faithfulness), FluidVoice (JSON-wrapped transcript) — [wispr-flow-alternatives.md, "AI cleanup prompts and guards"](../../wispr-flow-alternatives.md)
- Handy, Talk2Me's base, only falls back when the LLM returns an empty response or fails — [Handy actions.rs](https://github.com/cjpais/Handy/blob/e95d488805ed/src-tauri/src/actions.rs)
- Talk2Me's guard rejects six cases (Empty, Answered, TooLong, TooShort, Rewritten, LostPlaceholder). TooShort means fewer than 35% of the words survive when the speaker said 8 or more; Rewritten means fewer than 50% of content words survive — [guard.rs](../../../../app/src-tauri/crates/talk2me-core/src/guard.rs)
- Snippets: [OpenWhispr snippets.ts](https://github.com/OpenWhispr/openwhispr/blob/6d4a7d367990/src/utils/snippets.ts), [EnviousWispr SnippetExpansionStep.swift](https://github.com/saurabhav88/EnviousWispr/blob/e3a67ce01a95/Sources/EnviousWisprPipeline/SnippetExpansionStep.swift), [type4me SnippetStorage.swift](https://github.com/joewongjc/type4me/blob/632a25ad7a98/Sources/Type4Me/Services/SnippetStorage.swift)

**11 to 12. Linux Wayland and platforms: evidence**
- Repos naming each Wayland backend: wtype 43, ydotool 39, uinput 39, RemoteDesktop portal 19, dotool 13,
  virtual-keyboard protocol 11, libei/eitype 9, kwtype 7 — [references/manifest.tsv](../../../../references/manifest.tsv) (ripgrep over the corpus)
- Handy picks among wtype, dotool, ydotool, xdotool and kwtype per compositor, and Talk2Me inherits this — [Handy clipboard.rs](https://github.com/cjpais/Handy/blob/e95d488805ed/src-tauri/src/clipboard.rs), [Handy teardown](../../teardowns/cjpais__Handy.md)
- voxtype's output chain is wtype → eitype (libei) → dotool → ydotool → wl-copy → xclip; hex falls back to the RemoteDesktop portal — [voxtype teardown](../../teardowns/peteonrails__voxtype.md), [hex teardown](../../teardowns/anomalyco__hex.md)
- Platform counts use code signals (at least 3 lines of OS-specific API or `target_os`/`process.platform`
  branches). The signals overstate support: VoiceTypr shows Linux code, but its teardown found no Wayland handling — [VoiceTypr teardown](../../teardowns/ideaplexa__voicetypr.md)

**13 to 15. Shared libraries, evals, paid tiers: evidence**
- MCP: [hex meeting/mcp.rs](https://github.com/anomalyco/hex/blob/f5819f4c4cad/src/meeting/mcp.rs), [TypeWhisper MCPClientPlugin.swift](https://github.com/TypeWhisper/typewhisper-mac/blob/c739ed27b7fe/TypeWhisperPluginSDK/Plugins/MCPClientPlugin/MCPClientPlugin.swift), [voltip MCP handler](https://github.com/sunerpy/voltip/blob/00d438c1e9ed/crates/voltip-mcp/src/handler.rs)
- Marketplaces: TypeWhisper has a plugin SDK with 58 plugins and a Windows marketplace view; OpenLess has style packs with a marketplace and end-to-end-encrypted sync — [TypeWhisper mac teardown](../../teardowns/TypeWhisper__typewhisper-mac.md), [MarketplaceView.xaml.cs](https://github.com/TypeWhisper/typewhisper-win/blob/3092550bb669/src/TypeWhisper.WinUI/MarketplaceView.xaml.cs), [OpenLess marketplace.rs](https://github.com/Open-Less/openless/blob/2d11fb1e705e/openless-all/app/crates/openless-core/src/marketplace.rs)
- TypeWhisper imports a user's Wispr Flow data, which lowers the cost of switching away from the leader — [WisprFlowImportReader.swift](https://github.com/TypeWhisper/typewhisper-mac/blob/c739ed27b7fe/TypeWhisper/Services/WisprFlowImportReader.swift)
- Eval harnesses: [Blurt evals/dictation-prompt](https://github.com/AssemblyAI/blurt/blob/9101725822d2/evals/dictation-prompt/conftest.py), [VoiceTypr polish_eval.rs](https://github.com/ideaplexa/voicetypr/blob/f86e571df5bd/src-tauri/src/ai/polish_eval.rs), [openquack distillation corpus](https://github.com/larryxiao/openquack/blob/f16797e27e61/bench/distill_corpus/teacher_polish.py), [EnviousWispr overpolish-eval.py](https://github.com/saurabhav88/EnviousWispr/blob/e3a67ce01a95/scripts/eval/overpolish-eval.py), [dictus detector_eval.py](https://github.com/getdictus/dictus-ios/blob/af8019795c87/docs/research/575-normal-polish-damage/harness/detector_eval.py), [natter FormattingBench](https://github.com/iannuttall/natter/blob/d8d31f161096/Sources/NatterFormattingBench/main.swift)
- Talk2Me's harness runs 11 cases against a live model and prints what each produced. It has no expected outputs and gives no score — [eval_cleanup.rs](../../../../app/src-tauri/crates/talk2me-core/examples/eval_cleanup.rs)
- Paid code in open repos: VoiceInk (Polar keys), TypeWhisper (Polar plus a StoreKit premium service), VoiceTypr (own license server) — [VoiceInk LicenseManagementView.swift](https://github.com/Beingpax/VoiceInk/blob/66c14a2a548a/VoiceInk/Features/Licensing/Views/LicenseManagementView.swift), [TypeWhisper AppStorePremiumService.swift](https://github.com/TypeWhisper/typewhisper-mac/blob/c739ed27b7fe/AppStore/Sources/AppStorePremiumService.swift), [VoiceTypr license.rs](https://github.com/ideaplexa/voicetypr/blob/f86e571df5bd/src-tauri/src/commands/license.rs)
- MIT apps with licence checks: [speaktype LicenseManager.swift](https://github.com/karansinghgit/speaktype/blob/1e17f218a48d/speaktype/Services/LicenseManager.swift), [murmur LicenseStore.swift](https://github.com/janisbelozerovs-dev/murmur/blob/b7edfb8b64bb/Sources/Murmur/LicenseStore.swift), [dictus PaywallView.swift](https://github.com/getdictus/dictus-ios/blob/af8019795c87/DictusApp/Views/PaywallView.swift); pricing summary in [wispr-flow-alternatives.md, "How the paid ones charge"](../../wispr-flow-alternatives.md)

### Inferences
- Talk2Me's README list ("formats for the app you're in", "AI cleanup that can't go rogue", "works offline out of
  the box", "command mode and snippets", "lifetime license verified offline") describes features that are each
  present in 7–36% of repos, almost always including at least one MIT or Apache project with more stars. None
  of them is whitespace.
- The real whitespace is narrower than any feature: a cleanup or translation that is checked for meaning, runs on
  a small local model, works identically on Mac, Windows and Linux, and is measured against a scored test set.
  The parts exist separately (guards in about 21 repos, eval harnesses in about 26, all three desktops in 42),
  but no repo has a scored translation eval or a meaning check.
- Hands-free control (wake word, voice stop, deterministic correction commands, read-back) is uncommon in the
  "Wispr clone" segment but is standard in accessibility tools, which the clones mostly ignore.

### Gaps
- Counts are pattern-based with about 40 spot checks. Forks and code families are counted separately (Talvio and
  SpeakoFlow share code; ChordVox appears to be derived from OpenWhispr), which inflates some counts.
- Presence was measured, not quality. Nothing was built or run, so a counted feature may be broken or hidden
  behind a flag.
- Closed products (Wispr Flow, Superwhisper, Typeless, Aqua) are outside the corpus but were the first movers for
  several of these features.
- The read-back and correction-command counts are approximate. Generic words ("readback" of the clipboard,
  "scratch" variables) needed manual filtering, which was done for the top matches only.

## Q2. How fast do features spread between repos?

### Takeaway
Fast, and mostly by new entrants that ship the feature on day one. App-aware formatting went from 1 public repo
(February 2025) to 45 (November 2026). Local LLM cleanup, MCP, output guards and snippets each went from their
first public appearance to 10 or more repos within 6 to 12 months. Big apps add a rival's feature months later,
but small apps add it within weeks of their first commit: the median repo has app-aware formatting 22 days after
its first commit. Every differentiator in Talk2Me's README was already in at least 15 rivals before Talk2Me's
repository existed (27 November 2026).

### Cited Findings
- History method: because the clones are depth 1, a no-blobs history clone of each repo (`git clone --bare
  --filter=blob:none`) was fetched from GitHub on 28 November 2026. That gives 228 repos and 162,698 commits
  with file paths but no file contents. A feature's first appearance in a repo is the earliest of three dates:
  when a file named for the feature was first added (for example `*snippet*`, `*mcp*`, `*guard*`,
  `*app_style*`), when the files that implement it today were added, and the first commit subject naming the
  feature. Clones and history are not modified under `references/` — [references/manifest.tsv](../../../../references/manifest.tsv)

**App-aware formatting**
- VoiceInk's per-app "Power Mode" (`PowerModeConfig.swift`) is in its first public commit, 2025-02-22 ("Initial commit: Open-sourcing VoiceInk"). The repo was created 2024-10-20, so earlier development is not visible — [VoiceInk history](https://github.com/Beingpax/VoiceInk/commits/66c14a2a548a), [all-candidates.csv](../../all-candidates.csv)
- Followers, by date the feature file first appeared:
  - Amical's formatter prompt, 2025-06-28 — [history](https://github.com/amicalhq/amical/commits/c824e71afb2e/apps/desktop/src/pipeline/providers/formatting/formatter-prompt.ts)
  - TypeWhisper's AppFormatterService, 2026-03-20 — [history](https://github.com/TypeWhisper/typewhisper-mac/commits/c739ed27b7fe/TypeWhisper/Services/AppFormatterService.swift)
  - opentypeless's context_policy.rs, 2026-07-13 — [history](https://github.com/tover0314-w/opentypeless/commits/f5ad60298f53/src-tauri/src/llm/context_policy.rs)
  - VoiceTypr's app_category.rs, 2026-08-07 — [history](https://github.com/ideaplexa/voicetypr/commits/f86e571df5bd/src-tauri/src/writing/app_category.rs)
  - OpenWhispr's toneStyle.ts, 2026-10-20 — [history](https://github.com/OpenWhispr/openwhispr/commits/6d4a7d367990/src/config/toneStyle.ts)
- Spread across the 45 adopters: 1–2 within 3 months of VoiceInk and 3–7 within 6 months, depending on how
  strict the date evidence is. By half-year: 2 (2025 H1), 3–7 (2025 H2), 16–19 (2026 H1), 17–18 (2026 H2) — [references/manifest.tsv](../../../../references/manifest.tsv) (history analysis)

**Local LLM cleanup**
- OpenWhispr commit, 2025-08-11: "feat: added ability to select and download OSS reasoning models from hugging face using llamaCpp" — [OpenWhispr history](https://github.com/OpenWhispr/openwhispr/commits/6d4a7d367990)
- Handy added "LLM based post-processing" (#222) on 2025-11-05 and "Apple intel integration" (#391) on 2025-12-09 — [Handy history](https://github.com/cjpais/Handy/commits/e95d488805ed), [apple_intelligence.swift history](https://github.com/cjpais/Handy/commits/e95d488805ed/src-tauri/swift/apple_intelligence.swift)
- 59 of the 82 adopters have dateable feature files. By half-year: 2 (2025 H1), 8 (2025 H2), 25 (2026 H1), 24 (2026 H2); 5 within 6 months of the first.

**MCP**
- The earliest "mcp" commit (Epicenter, 2025-08-07, "chore: add svelte mcp server") is developer tooling, not
  a product feature. Product MCP code starts in 2026:
  - transcripted, 2026-03-30; typeflux, 2026-04-03; Deskdrop, 2026-04-11; pindrop, 2026-04-15; freestyle, 2026-05-26; HoldSpeak, 2026-06-03; OpenLess, 2026-06-07 (7 repos within about 3 months)
  - TypeWhisper's MCP plugin, 2026-08-10 — [history](https://github.com/TypeWhisper/typewhisper-mac/commits/c739ed27b7fe/TypeWhisperPluginSDK/Plugins/MCPClientPlugin/MCPClientPlugin.swift)
  - hex's `meeting/mcp.rs`, 2026-10-31 — [history](https://github.com/anomalyco/hex/commits/f5819f4c4cad/src/meeting/mcp.rs)
  - 23 repos by November 2026

**LLM output guards (dedicated modules)**
- First dedicated guard: aidictation, 2025-12-06. 7 of the 15 dedicated-module adopters (excluding the
  teardown-verified ones) followed within 6 months.
- In about 3 months of 2026, four notable apps added guards:
  - FreeFlow's TranscriptTextCore.swift, 2026-08-18 — [history](https://github.com/zachlatta/freeflow/commits/37786464bb24/Sources/TranscriptTextCore.swift)
  - VoiceTypr's output_guard.rs, 2026-10-03 — [history](https://github.com/ideaplexa/voicetypr/commits/f86e571df5bd/src-tauri/src/ai/output_guard.rs)
  - Muesli's MuesliCleanupV2Prompt.swift, 2026-10-22 — [history](https://github.com/Muesli-HQ/muesli/commits/bd3c6660fc6d/native/MuesliNative/Sources/MuesliNativeApp/MuesliCleanupV2Prompt.swift)
  - hex's CleanupGuard.swift, 2026-11-22 — [history](https://github.com/anomalyco/hex/commits/f5819f4c4cad/ios/HEXShared/Formatting/CleanupGuard.swift)

**Eval harnesses, snippets, learning, marketplaces**
- Eval harnesses arrived late and recently: VoiceTypr's polish_eval.rs on 2026-10-02, Blurt's evals on 2026-11-25 — [VoiceTypr history](https://github.com/ideaplexa/voicetypr/commits/f86e571df5bd/src-tauri/src/ai/polish_eval.rs), [Blurt history](https://github.com/AssemblyAI/blurt/commits/9101725822d2/evals/dictation-prompt/conftest.py)
- Snippets: first file named for snippets 2025-12-31 (dicta; Amical's database schema had snippets from 2025-06-25). 7 adopters within 3 months and 12 within 6. OpenWhispr's snippets.ts is from 2026-06-12 — [OpenWhispr history](https://github.com/OpenWhispr/openwhispr/commits/6d4a7d367990/src/utils/snippets.ts)
- Learning from corrections: OpenWhispr's correctionLearner.js on 2026-02-25; VoiceInk's AutoLearnService.swift on 2026-09-12, about 7 months later — [OpenWhispr history](https://github.com/OpenWhispr/openwhispr/commits/6d4a7d367990/src/utils/correctionLearner.js), [VoiceInk history](https://github.com/Beingpax/VoiceInk/commits/66c14a2a548a/VoiceInk/Features/Dictionary/AutoLearn/AutoLearnService.swift)
- Marketplace: OpenLess's marketplace.rs is from 2026-09-06 — [history](https://github.com/Open-Less/openless/commits/2d11fb1e705e/openless-all/app/crates/openless-core/src/marketplace.rs)
- TypeWhisper's Wispr Flow importer is from 2026-09-27 — [history](https://github.com/TypeWhisper/typewhisper-mac/commits/c739ed27b7fe/TypeWhisper/Services/WisprFlowImportReader.swift)

**Share of new repos that ship each feature, by creation half-year**

Cohort sizes (repos created, from all-candidates.csv): before 2025: 30; 2025 H1: 17; 2025 H2: 41; 2026 H1: 85;
2026 H2: 55 — [all-candidates.csv](../../all-candidates.csv)

| Feature | Before 2025 | 2025 H1 | 2025 H2 | 2026 H1 | 2026 H2 |
| --- | ---: | ---: | ---: | ---: | ---: |
| App-aware formatting | 7% | 12% | 15% | 24% | 27% |
| On-device LLM runtime | 10% | 29% | 29% | 40% | 51% |
| Dedicated output guard | 3% | 0% | 12% | 14% | 18% |
| Snippets | 7% | 12% | 5% | 24% | 18% |
| MCP | 7% | 0% | 7% | 15% | 9% |

**Time from a repo's first public commit to the feature** (feature-named files only)
- App-aware formatting: median 22 days; 54% within 30 days
- On-device LLM: median 17 days; 56% within 30 days
- Snippets: median 32 days
- Output guards: median 36 days
- MCP: median 80 days

**Talk2Me's own timing**
- The Talk2Me repository was created 2026-11-27 and has 22 commits — [GitHub API for TayoAki/Talk2Me](https://github.com/TayoAki/Talk2Me)
- Its differentiators (app-aware styles, guards, local llama.cpp, snippets, command mode) were each already in at
  least 15 rivals by that date (table in Q1) — [README](../../../../README.md)

### Inferences
- Copying is not slow. Any feature visible in a popular app shows up in new small repos within one or two
  quarters, and inside the first month of a new repo's life. The bottleneck is a team's priorities, not
  difficulty: the large apps (TypeWhisper, OpenWhispr, VoiceTypr, hex) took 4 to 18 months to add features
  others already had, then did so in one push.
- AI coding tools appear to be speeding this up. 2026 H1 and H2 cohorts adopt every feature at roughly twice
  the 2025 rate, and many 2026 repos ship app categories, guards and local LLMs in their first week. This
  inference fits the data but was not tested directly.
- Any feature Talk2Me launches should be expected in a free MIT clone within about 3 to 6 months if it is
  visible and popular.

### Gaps
- Public history starts at open-sourcing for many repos (VoiceInk's first public commit already had Power Mode),
  so the first-appearance dates are upper bounds and "days from first commit" understates private development.
- The history clones are from 28 November 2026 default branches, not the pinned manifest commits; squashed
  imports and renames can move dates. Dates for a few repos differed by up to about 4 months depending on the
  evidence rule (file vs. path vs. commit message), and both values are reported above.
- Diffusion is inferred from timing. Whether one repo copied another (rather than both copying Wispr Flow or
  Superwhisper) cannot be shown from history alone.

## Q3. Licensing: who can reuse whose code, and what can rivals take from Talk2Me?

### Takeaway
Two thirds of the clones (156 of 228) and 12 of the 20 most-starred are permissive (MIT, Apache, ISC). Anyone,
including Talk2Me's rivals, can lift their code, so a feature built from Handy, OpenWhispr, hex, Amical or
FreeFlow code is not defensible. 55 repos are GPL or AGPL (VoiceInk, FluidVoice, TypeWhisper, OpenLess,
VoiceTypr, Voquill, murmure): Talk2Me cannot use their code, but they can copy any idea Talk2Me ships. Talk2Me's
proprietary source is in a public GitHub repository, so rivals can read its prompts, app-category tables and
guard thresholds and write their own versions without copying a line.

### Cited Findings
- Licence families of the 228 clones, read from each LICENSE file where the GitHub API said NOASSERTION or none:
  permissive 156, GPL 35, AGPL 20, no licence 12, custom 3, MPL 1, Business Source License 1 — [references/manifest.tsv](../../../../references/manifest.tsv)
- The 20 most-starred: 12 permissive, 4 GPL, 2 AGPL, 1 MPL (dsnote), 1 with no licence (ghost-pepper). The 50
  most-starred: 27 permissive, 11 GPL, 7 AGPL, 3 none, 1 MPL, 1 BSL — [all-candidates.csv](../../all-candidates.csv)
- GitHub's licence field says NOASSERTION for several copyleft repos whose LICENSE file is GPL or AGPL: VoiceInk
  (GPL-3.0), Epicenter (AGPL-3.0), Voquill (AGPL-3.0, with a proprietary `enterprise/`), macparakeet (GPL-3.0),
  music-island (GPL-3.0). Detto is under the Business Source License 1.1 — [manifest.tsv](../../../../references/manifest.tsv), [Voquill teardown](../../teardowns/voquill__voquill.md)
- Permissive leaders that anyone may reuse:
  - Handy (40.5k stars, MIT) — [Handy teardown](../../teardowns/cjpais__Handy.md)
  - OpenWhispr (12.3k, MIT), hex (8.9k, MIT), CapsWriter-Offline (7.2k, MIT), OpenSuperWhisper (3.2k, MIT), FreeFlow (3.2k, MIT), Muesli and Amical (1.7k each, MIT) — [all-candidates.csv](../../all-candidates.csv)
- Copyleft leaders, whose ideas may be studied but not their code:
  - FluidVoice (13.3k, GPL-3.0), VoiceInk (7.2k, GPL-3.0), OpenLess (4.2k, AGPL-3.0; 1.x was MIT), TypeWhisper (1.9k, GPL-3.0 or paid commercial), murmure (1.2k, AGPL-3.0), Voquill (1.0k, AGPL-3.0), VoiceTypr (748, AGPL-3.0) — [all-candidates.csv](../../all-candidates.csv), [OpenLess teardown](../../teardowns/Open-Less__openless.md)
- Permissive implementations exist for every feature in the Q1 table. For example: app-aware 27 permissive repos,
  on-device LLM 59, translation 41, learning 29, snippets 23, Wayland 38, MCP 13, dedicated guards 12 — [references/manifest.tsv](../../../../references/manifest.tsv)
- Talk2Me is declared proprietary (`license = "LicenseRef-Talk2Me-Proprietary"`), built on MIT Handy and shipping MIT llama.cpp — [talk2me-core Cargo.toml](../../../../app/src-tauri/crates/talk2me-core/Cargo.toml), [README](../../../../README.md)
- The repository is public. The GitHub API returned `"private": false, "visibility": "public"`, created
  2026-11-27T17:23:40Z. Tracked files include the full app, `talk2me-core` (prompts, styles, guards, snippets,
  licence verification), the licence-issuing tool `app/src-tauri/crates/talk2me-license/` and
  `license-server/src/index.js` — [github.com/TayoAki/Talk2Me](https://github.com/TayoAki/Talk2Me)
- Signing keys are excluded from git (`*.key`, `*signing*.key` in `.gitignore`). Licence checks are Ed25519
  verification with a public key, which does not depend on the code being secret — [.gitignore](../../../../.gitignore), [license.rs](../../../../app/src-tauri/crates/talk2me-core/src/license.rs)

### Inferences
- **What rivals can legally take from Talk2Me.** No code: a proprietary licence grants no reuse rights, and the
  MIT notice covers only the Handy-derived parts, which rivals can get from Handy anyway. Every idea, though,
  is open to them: copyright does not protect methods, category lists, thresholds or the feature concept.
  Because the repo is public, a rival can read the exact guard rules (35% word floor, 50% content-word
  retention), the app classifier and the prompts, then rewrite them in an afternoon. Verbatim copying of
  prompt text could infringe, but enforcing that against free open-source projects is impractical.
- **What a public repo implies.** It gives away the secrecy part of any engineering lead. It also makes the
  offline licence check easier to patch out, though a determined user can patch any client binary. It adds
  credibility ("you can read what it does"), which helps privacy positioning, but there is no licence pressure
  on rivals in either direction.
- **Copyleft cuts one way.** GPL/AGPL rivals (VoiceInk, TypeWhisper, OpenLess, VoiceTypr) can study Talk2Me's
  public code and reimplement it under GPL. Talk2Me cannot take theirs, so in a pure code race Talk2Me sees the
  same ideas but can reuse less code.
- If the owner wants code-level secrecy for future tuning assets (eval sets, prompt variants, fine-tune data),
  those should live in a private repo or be shipped only as compiled artifacts. That is a decision for the
  owner, not a finding.

### Gaps
- No legal review. The above is general copyright reasoning, not legal advice. Whether prompts are
  copyrightable, and in which jurisdictions, was not researched.
- Licences of third-party models and of dependencies outside each repo (Handy's `handy-keys` and
  `transcribe-cpp` crates, model weights) were not re-checked here. The earlier survey covers some of them —
  [wispr-flow-alternatives.md](../../wispr-flow-alternatives.md)

## Q4. Is there any feature Talk2Me could own that others won't or can't quickly copy?

### Takeaway
No single feature is a moat. Everything Talk2Me has today is table stakes or rare-but-easy. The only candidates
that are rare and hard to copy are not features but quality programmes:
- offline translation into English with verified meaning, measured per language on a scored test set
- local-model cleanup measured against a public scored eval set, kept equally good on all three desktop OSes

Even these are copyable by a funded rival within months. The lasting advantage would be the accumulated test
data, tuning and track record, plus price and distribution, not the feature itself.

### Cited Findings
- **Table stakes** (in more than 15% of repos, or in many of the 50 most-starred):
  - on-device LLM runtime: 82 repos, 51% of 2026 H2 new repos, 18 of the top 50
  - Ollama support: 87
  - translation mode: 64, 20 of the top 50
  - app-aware formatting: 45, 18 of the top 50
  - learning from corrections: 50
  - import/export: 72
  - Wayland typing: 55–64
  - Windows support: 91
  - snippets: 36
  - prompt hotkeys: 37

  [references/manifest.tsv](../../../../references/manifest.tsv) (Q1 table)
- **Rare (under 10%) but easy to copy**, because ready-made engines exist or the code is small:
  - wake word: 11 repos; murmure ships its own module
  - read-back TTS: about 14; OS speech APIs exist on every platform
  - MCP: 23; official SDKs
  - dedicated output guards: 15 (about 21 with teardown-verified ones); Talk2Me's whole guard is 569 lines including tests
  - deterministic correction commands: about 15
  - document templates: 12

  [guard.rs](../../../../app/src-tauri/crates/talk2me-core/src/guard.rs), [murmure wake_word.rs](https://github.com/Kieirra/murmure/blob/5f3ff050314f/src-tauri/src/wake_word/wake_word.rs)
- **Rare and harder**:
  - Meaning-verified translation: 0 repos. Offline machine translation outside Apple's framework: 1 repo
    (LibreTranslate on Linux). A 1.5B local model reversed a negation in the smoke test.
  - Scored cleanup eval sets: about 26 repos. Most are tied to cloud models (Blurt, AssemblyAI) or one OS.
    Talk2Me's 11 cases are unscored.
  - All three desktops: only 42 repos, and the polished native apps are mostly macOS-only (62 macOS-only repos).

  [translation-smoke-test.md](../../positioning/translation-smoke-test.md), [eval_cleanup.rs](../../../../app/src-tauri/crates/talk2me-core/examples/eval_cleanup.rs), [wispr-flow-alternatives.md](../../wispr-flow-alternatives.md)
- **Cross-platform reach is not unique.** Free MIT apps already run on all three desktops with local models:
  Handy (40.5k stars), OpenWhispr (12.3k, bundled llama-server), hex (8.9k, Wayland portals) — [OpenWhispr llamaServer.js](https://github.com/OpenWhispr/openwhispr/blob/6d4a7d367990/src/helpers/llamaServer.js), [hex teardown](../../teardowns/anomalyco__hex.md)
- **Fine-tuned local cleanup models exist but are scarce or closed.** FluidVoice markets a "custom trained AI
  enhancement model" whose runtime is closed; Muesli ships its own fine-tunes; openquack has a distillation
  corpus — [all-candidates.csv](../../all-candidates.csv), [FluidVoice teardown](../../teardowns/altic-dev__FluidVoice.md), [Muesli teardown](../../teardowns/Muesli-HQ__muesli.md), [openquack teacher_polish.py](https://github.com/larryxiao/openquack/blob/f16797e27e61/bench/distill_corpus/teacher_polish.py)
- **Translation is free elsewhere.** Typeless gives translation away on its free tier, and people already paste
  drafts into ChatGPT, so "it translates" alone will not sell — [positioning.md](../../positioning.md)

### Inferences
- **Not moats** (a competent developer, especially with AI coding help, rebuilds each in days to weeks, and the
  history shows they do):
  - app-aware formatting
  - bundled local LLM
  - output guards
  - snippets and command mode
  - offline Ed25519 licensing
  - Wayland typing
  - MCP
  - wake word
  - TTS read-back
  - correction commands
  - templates
- **Defensible only as an ongoing quality programme:**
  1. **"Send English you can trust."** Offline translation plus a meaning check: back-translation, or
     consistency checks on numbers, dates, names and negations, with flagged spans shown to the user. It needs a
     multilingual test set with gold answers, per-language model choice and tuning, and regression runs on every
     model or prompt change. It answers the trust risk the positioning work raised. Nobody in 228 repos does it.
  2. **A public, scored cleanup benchmark** run on small local models on Mac, Windows and Linux, published with
     each release. The tests are easy to copy once published; the accumulated failure cases and the tuning
     behind the scores are not.
  3. **Tuned small models** (fine-tunes or distillations from that eval data) shipped under a permissive model
     licence. Rivals could train their own, but they would need comparable data.
- **Why even these are weak moats:**
  - OpenWhispr, hex and TypeWhisper have larger teams and user bases and add a rival's feature in one release.
  - Apple's Translation framework and stronger small models will narrow the quality gap.
  - Talk2Me's public repo exposes the method.
- **What a $10 app can realistically hold:**
  - a measured quality lead in one wedge (non-native speakers writing English) on all three OSes
  - a price and distribution position: cheapest one-time, offline, cross-platform
  - fast iteration on its own eval data
- Moving the eval sets and tuning data out of the public repo would keep the one non-obvious asset from being
  read directly. That is optional and for the owner to decide.

### Gaps
- No measurement of actual quality differences. Whether Talk2Me's cleanup or translation is better than
  OpenWhispr's or hex's local paths would need a shared benchmark run, which was not done.
- No data on whether users value verified translation enough to pay. The positioning notes found only about 2
  explicit requests — [positioning.md](../../positioning.md)
- The effort to build a meaning-check for translation (back-translation cost on a 4B local model, false-positive
  rate) is unmeasured.
