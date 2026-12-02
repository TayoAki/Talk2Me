# Marshmemos Web

Voice notes and meeting notes in a browser, on a phone or a computer, installable
as an app (a PWA). It is the companion to the desktop app for the places the
desktop app can't go.

- **Speech is transcribed on the device.** Whisper Base runs in the browser
  (transformers.js on WebAssembly). The recording never leaves the device.
- **Notes are written by an AI endpoint you choose**: OpenAI, OpenRouter, Groq,
  or your own Ollama or llama.cpp server. Only the transcript's text is sent, and
  only there.
- **The same rules as the desktop app.** Transcripts, prompts, the board minutes
  template, the check for numbers nobody said and the Markdown file format all come
  from `marshmemos-core`, compiled to WebAssembly in
  [`app/src-tauri/crates/marshmemos-wasm`](../app/src-tauri/crates/marshmemos-wasm).
- **Meetings without a bot.** In Chrome or Edge on a computer, Meeting notes asks
  which tab to share. Share the Meet, Zoom or Teams tab with "Share tab audio" on,
  and the tab's sound is recorded as "Others" and your microphone as "You". On
  Windows and ChromeOS, sharing the whole screen with its sound also works for
  meeting apps outside the browser.
- **To the desktop app.** Share or Download saves a note as Markdown. Saved into
  the folder the desktop app syncs (Files → iCloud Drive, Dropbox, Google Drive or
  OneDrive on a phone), it becomes a note in the desktop app, where it can be
  searched and read by AI assistants over MCP.

- **Study and ask.** A note's Study tab makes study cards (flip, then Still
  learning or Know it) and a five-question quiz, and its Ask tab answers questions
  about it, with the times they come from; both are written from the note and its
  transcript only, by the same rules as everything else (`marshmemos_core::study`).
  The recording plays from a player docked at the bottom, and every transcript time
  plays from there.
- **From the desktop app.** "Open notes from the desktop app" reads the synced
  folder's Markdown files: the whole folder in Chrome or Edge on a computer, picked
  files elsewhere. Desktop notes appear here, and edits saved back from here reach
  the desktop app as edits to the same note.

| | Voice notes | Meeting notes |
| --- | --- | --- |
| Chrome or Edge on a computer | Yes | Yes: share the meeting's tab |
| Firefox or Safari on a computer | Yes | No: these browsers don't share a tab's sound |
| iPhone, iPad, Android (app or browser) | Yes | No: record the room as a voice note |

## Phone apps

`android/` and `ios/` are Capacitor projects that carry the built site
(`dist/`) as installable Android and iPhone apps: the same app, with its files on
the phone, the microphone permission declared, and Share opening the phone's share
sheet (Save to Files puts a note in the synced folder). The "Phone apps" workflow
([`.github/workflows/phone-apps.yml`](../.github/workflows/phone-apps.yml)) builds
both, records and transcribes a voice note on an Android emulator, and starts the
iPhone app in the simulator.

```bash
bun run build && bun run cap:sync   # copy the site into both projects
cd android && ./gradlew assembleDebug  # needs the Android SDK
open ios/App/App.xcodeproj             # build and run from Xcode on a Mac
```

Store builds need an Apple developer account and a Play Console account, and
their signing keys, which never go in this repository. `bun run icons` redraws
the apps' icons and splash screens from the desktop app's icon.

**Apple Watch.** `ios/App/Watch/` is a watchOS app inside the iPhone app: one
button records a voice note, and WatchConnectivity sends it to the iPhone (queued
until the phone is in reach). The iPhone app's native side keeps it
(`ios/App/App/WatchInbox.swift`) until the web code makes it a voice note,
transcribed and written up like any other (`src/lib/watch.ts`). CI pairs a
simulated watch with a simulated iPhone, records on the watch and checks the
iPhone receives it.

Not done yet: recording with the screen locked (the apps record while open), a
home-screen widget, and complications for the watch face.

## Chrome and Edge extension

The same app as an extension, for the two things a web page can't do well:

- **Meeting notes from a tab, with no share dialog and no bot.** On a Meet,
  Zoom or Teams tab, click the Marshmemos button and choose **Meeting notes
  from this tab**. Marshmemos opens in a small window and records the tab's
  sound (labelled Others) with your microphone (labelled You); you still hear
  the call.
- **Dictation into any text box.** Click into a text box on any site and press
  **Alt+Shift+D** (or choose **Dictate here**), talk, and press it again: what
  you said is typed where you were.

Both are transcribed on your computer; notes and settings work as in the web
app. Build it with `bun run build:extension`, then load `dist-extension/` from
`chrome://extensions` or `edge://extensions` with developer mode on (**Load
unpacked**). CI keeps a built copy as the `marshmemos-extension` artifact of
the "Web app" workflow. Dictation asks for the microphone once, in a page of
its own. Code: `extension/` (manifest, service worker, toolbar menu, page
script), `src/offscreen.ts` (the dictation recorder) and
`tests/e2e-extension.mjs`.

## Run it

```bash
bun install
bun run dev        # http://localhost:5174; builds nothing, so build the WebAssembly first:
bun run build:wasm # needs Rust, the wasm32-unknown-unknown target and wasm-bindgen-cli 0.2.110
```

`bun run build` builds the WebAssembly, type-checks and writes a static site to
`dist/`. Host it anywhere that serves files over HTTPS (browsers only allow the
microphone on secure pages): Cloudflare Pages, Netlify, GitHub Pages, S3. For a
subfolder, build with `bunx vite build --base /marshmemos/`. The "Publish the web
app" workflow puts it on this repository's GitHub Pages address when started by
hand, once Settings → Pages → Source is set to "GitHub Actions".

The speech engine (`ort-wasm-simd-threaded.jsep.wasm`, about 21 MB, 5 MB
compressed) is served by the site itself. The Whisper files (about 80 MB) download
from huggingface.co on first use, or ahead of time from Settings, and are cached
for offline use.

AI endpoints must allow requests from a web page (CORS). OpenAI, OpenRouter and
llama.cpp's server do. For Ollama, start it with `OLLAMA_ORIGINS` set to the
site's address.

After changing dependencies, regenerate `public/THIRD_PARTY_NOTICES.txt` with
`bun run notices`.

## Tests

The tests drive the real app in Chromium: they record, transcribe with Whisper,
write the note and export it. They check what was heard and that no request goes
to any host but the app's own. CI runs them in the "Web app" workflow
([`.github/workflows/web.yml`](../.github/workflows/web.yml)).

```bash
bun run test:models                      # Whisper into public/models (78 MB)
bun run test:stub-llm &                  # or any OpenAI-compatible server
MARSHMEMOS_TEST_LLM=http://127.0.0.1:8097 bun run dev &
espeak-ng -w memo.wav "Note to self. Call the roofing company on Tuesday."
bun run test:voice memo.wav
```

- **`test:voice`** plays a WAV file through Chromium's fake microphone. The memo
  should mention calling the roofing company on Tuesday.
- **`test:meeting me.wav others.wav`** opens a second tab as the meeting, shares
  its audio and plays the other people's voices in it. Your side is spoken into a
  real microphone, because Chromium's fake devices would replace the shared tab's
  sound. That needs PulseAudio with a sink feeding the default source, and a
  display, because headless Chromium plays no sound:

```bash
pactl load-module module-null-sink sink_name=speakers
pactl set-default-sink speakers
pactl load-module module-null-sink sink_name=micsink
pactl load-module module-remap-source source_name=mic master=micsink.monitor
pactl set-default-source mic
xvfb-run -a bun run test:meeting me.wav others.wav
```

The meeting test checks that your words are labelled You and the tab's are
labelled Others, in the order they were said.
