// A voice note end to end in a real browser: Chromium's fake microphone plays
// a spoken memo, Marshmemos Web records it, transcribes it on the device with
// Whisper, writes the note with the AI endpoint, and exports Markdown.
//
// Needs the app served on :5174 (`bun run dev`, or `bun run build` and
// `bunx vite preview`) with MARSHMEMOS_TEST_LLM set to an OpenAI-compatible
// server and the Whisper files in public/models (see web/README.md):
//   node tests/e2e.mjs memo.wav screenshot-dir memo-de.wav
// The memo should ask to call the roofing company on Tuesday; memo-de.wav is
// the same note in German.
import { readFileSync, writeFileSync } from "node:fs";
import { base, download, launch, report, waitForNote } from "./helpers.mjs";

const [speech, shots = ".", german] = process.argv.slice(2);
if (!speech || !german) {
  console.error("usage: node tests/e2e.mjs memo.wav screenshot-dir memo-de.wav");
  process.exit(2);
}

const { browser, page, thirdParty } = await launch({ fakeMicrophone: speech });
// The language each recording was heard in (the setting is left on automatic).
const heard = [];
page.on("console", (m) => {
  const said = /Marshmemos heard (\w+)/.exec(m.text());
  if (said) heard.push(said[1]);
});
await page.goto(`${base}/?models=/models/`);
await page.getByRole("button", { name: /Voice note/ }).click();
await page.getByText("Recording a voice note").waitFor();
await page.waitForTimeout(10_500);
await page.screenshot({ path: `${shots}/web-recording.png` });
// Pausing holds the timer still; resuming carries on.
const timer = page.locator("section span.font-mono");
await page.getByRole("button", { name: "Pause" }).click();
const pausedAt = await timer.innerText();
await page.waitForTimeout(1_500);
const stillAt = await timer.innerText();
const saysPaused = await page.getByText("Paused", { exact: true }).isVisible();
await page.getByRole("button", { name: "Resume" }).click();
await page.waitForTimeout(1_200);
const resumedAt = await timer.innerText();
await page.getByRole("button", { name: /Stop and write notes/ }).click();

const { notes, transcript } = await waitForNote(page, shots, "web-note");
// Studying and questioning the note, from the AI endpoint.
await page.getByRole("button", { name: "Study", exact: true }).click();
await page.getByRole("button", { name: "Make", exact: true }).first().click();
await page.getByRole("button", { name: "Start" }).first().waitFor({ timeout: 300_000 });
await page.getByRole("button", { name: "Start" }).first().click();
const question = await page.getByRole("button", { name: "Show the answer" }).innerText();
await page.getByRole("button", { name: "Show the answer" }).click();
const answer = await page.getByRole("button", { name: "Show the question" }).innerText();
await page.screenshot({ path: `${shots}/web-study-card.png` });
await page.getByRole("button", { name: "Stop studying" }).click();
await page.getByRole("button", { name: "Make", exact: true }).first().click();
await page.getByRole("button", { name: "Start" }).nth(1).waitFor({ timeout: 300_000 });
await page.getByRole("button", { name: "Start" }).nth(1).click();
await page.locator("ul li button").first().click();
const quizMarked = await page.getByLabel(/^(Right|Wrong)$/).count();
await page.getByRole("button", { name: "Stop the quiz" }).click();
await page.getByRole("button", { name: "Ask", exact: true }).click();
await page.getByRole("button", { name: "What was decided?" }).click();
await page.locator("[data-answer]").first().waitFor({ timeout: 300_000 });
const asked = await page.locator("[data-answer]").first().innerText();
console.log(`card: ${question} -> ${answer}\nasked: ${asked}`);
await page.getByRole("button", { name: "Notes", exact: true }).click();

const file = await download(page);
// Kept for checking how the desktop app reads it.
writeFileSync(`${shots}/${file.name}`, file.markdown);
console.log(`--- exported ${file.name} ---\n${file.markdown.slice(0, 220)}`);

// The desktop app's side of the synced folder: this note after the desktop
// took it in (its own id, and a title edited there), and a note that only
// the desktop app has. A stand-in folder picker hands them to the page.
const desktopFiles = [
  {
    name: file.name.replace(/\(w\d+\)\.md$/, "(42).md"),
    text: file.markdown
      .replace(/marshmemos_web_id: \d+/, "marshmemos_id: 42")
      .replace(/^# .*$/m, "# Roof leak (edited on the desktop)"),
  },
  {
    name: "2026-11-30 Board meeting (7).md",
    text: [
      "---",
      'title: "Board meeting"',
      "created: 2026-11-30T18:00:00Z",
      "kind: meeting",
      "duration_minutes: 45",
      'tags: ["board"]',
      "marshmemos_id: 7",
      "---",
      "",
      "# Board meeting",
      "",
      "_2026-11-30T18:00:00Z · Meeting · 45 min_",
      "",
      "## Summary",
      "The board approved the pool budget.",
      "",
      "## Transcript",
      "",
      "[00:00] Others: All in favour of the pool budget? Approved.",
    ].join("\n"),
  },
  { name: "Shopping list.md", text: "eggs, milk" },
];
await page.evaluate((files) => {
  window.showDirectoryPicker = async () => ({
    async *values() {
      for (const f of files) {
        yield { kind: "file", name: f.name, getFile: async () => new File([f.text], f.name) };
      }
      yield { kind: "directory", name: "Inbox" };
    },
  });
}, desktopFiles);
await page.getByRole("button", { name: /All notes/ }).click();
await page.getByRole("button", { name: /Open notes from the desktop app/ }).click();
const opened = await page.getByRole("status").innerText();
const listed = await page.locator("main").innerText();
await page.screenshot({ path: `${shots}/web-desktop-notes.png`, fullPage: true });
await page.getByRole("button", { name: /Open notes from the desktop app/ }).click();
await page.getByText(/No new notes/).waitFor();
// Phones pick files instead of a folder: the same files change nothing now.
await page.getByLabel("Note files").setInputFiles(
  desktopFiles.map((f) => ({
    name: f.name,
    mimeType: "text/markdown",
    buffer: Buffer.from(f.text),
  })),
);
const again = await page.getByRole("status").innerText();
await page.getByText("Roof leak (edited on the desktop)").click();
const back = await download(page);
console.log(`opened: ${opened} | again: ${again}\n--- saved back as ${back.name} ---`);

// A note left processing when the app closed (as a phone does to an app in
// the background) is finished when the app opens again.
const notesDb = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open("marshmemos-web");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
const resumedId = await page.evaluate(async (openDb) => {
  const db = await eval(openDb)();
  const all = await new Promise((res) => {
    const r = db.transaction("notes").objectStore("notes").getAll();
    r.onsuccess = () => res(r.result);
  });
  const note = all.find((n) => n.audio.length > 0);
  await new Promise((res, rej) => {
    const tx = db.transaction("notes", "readwrite");
    tx.objectStore("notes").put({
      ...note,
      status: "processing",
      stage: "Transcribing on this device (40%)…",
      transcript: "",
      body: "",
    });
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
  db.close();
  return note.id;
}, notesDb.toString());
await page.reload();
const resumed = await page.evaluate(
  async ([openDb, id]) => {
    const db = await eval(openDb)();
    for (let i = 0; i < 150; i++) {
      const note = await new Promise((res) => {
        const r = db.transaction("notes").objectStore("notes").get(id);
        r.onsuccess = () => res(r.result);
      });
      if (note.status !== "processing") return note;
      await new Promise((r) => setTimeout(r, 2000));
    }
    return { status: "still processing" };
  },
  [notesDb.toString(), resumedId],
);
console.log(`resumed: ${resumed.status} | ${(resumed.transcript ?? "").slice(0, 80)}`);

// A German memo, imported with the language setting left on automatic, is
// transcribed in German.
await page.locator('input[type="file"][accept^="audio"]').setInputFiles({
  name: "memo-de.wav",
  mimeType: "audio/wav",
  buffer: readFileSync(german),
});
await page.getByRole("button", { name: "Transcript", exact: true }).click();
const germanTranscript = await page
  .locator("[data-transcript]")
  .filter({ hasText: /\w{4}/ })
  .first()
  .waitFor({ timeout: 300_000 })
  .then(() => page.locator("[data-transcript]").innerText());
console.log(`German memo (heard ${heard.join(", ")}): ${germanTranscript.slice(0, 160)}`);

// Settings opens on its own, without the recorder and list, and saves from its top bar.
await page.getByRole("button", { name: /All notes/ }).click();
await page.getByRole("button", { name: "Settings" }).click();
const settingsAlone =
  (await page.getByLabel("Spoken language").isVisible()) &&
  (await page.getByPlaceholder("Search notes").count()) === 0;
await page.getByLabel("Spoken language").selectOption("de");
await page.getByRole("button", { name: "Save" }).click();
await page.getByRole("button", { name: "Settings" }).click();
const savedLanguage = await page.getByLabel("Spoken language").inputValue();
await page.getByLabel("Spoken language").selectOption("auto");
await page.getByRole("button", { name: "Save" }).click();
const backHome = await page.getByPlaceholder("Search notes").isVisible();

// The Android voice keyboard's page: what's said is typed through the keyboard.
const keyboardPage = await page.context().newPage();
await keyboardPage.addInitScript(() => {
  window.typed = [];
  window.MarshmemosKeyboard = {
    commit: (text) => window.typed.push(text),
    deleteBack() {},
    nextKeyboard() {},
    openApp() {},
  };
});
await keyboardPage.goto(`${base}/keyboard.html?models=/models/`);
await keyboardPage.getByText("Tap to talk").waitFor();
// Handed over as a blob: the app's service worker answers this origin's
// requests, so a test route wouldn't see them.
await keyboardPage.evaluate(async (wav) => {
  const bytes = Uint8Array.from(atob(wav), (c) => c.charCodeAt(0));
  await window.dictateUrl(URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })));
}, readFileSync(speech).toString("base64"));
const keyboardTyped = (await keyboardPage.evaluate(() => window.typed)).join(" ");
await keyboardPage.screenshot({ path: `${shots}/web-keyboard.png` });
await keyboardPage.close();
console.log(`keyboard typed: ${keyboardTyped}`);

// Dictation for the iPhone voice keyboard: the app opens to listen
// (marshmemos://dictate on iPhone; ?start=dictate here), and what's said is
// written out ready for the keyboard to type.
await page.goto(`${base}/?models=/models/&start=dictate`);
await page.getByText("Dictating for the keyboard").waitFor({ timeout: 20_000 });
await page.waitForTimeout(10_500);
await page.getByRole("button", { name: /Stop and type it/ }).click();
const dictated = await page
  .locator("[data-dictated]")
  .innerText({ timeout: 300_000 })
  .catch(() => "");
console.log(`dictated: ${dictated}`);
await page.getByRole("button", { name: "Done" }).click();

// The installed app's "Voice note" shortcut (manifest.webmanifest) opens it recording.
await page.goto(`${base}/?models=/models/&start=voice`);
const fromShortcut = await page
  .getByText("Recording a voice note")
  .waitFor({ timeout: 20_000 })
  .then(
    () => true,
    () => false,
  );
const shortcutUrl = page.url();
if (fromShortcut) await page.getByRole("button", { name: /Discard/ }).click();

await report(browser, [
  [
    `pausing holds the timer (${pausedAt}, ${stillAt}, then ${resumedAt})`,
    saysPaused && pausedAt === stillAt && resumedAt !== stillAt,
  ],
  ["study cards made and flipped", /Question/.test(question) && /Answer/.test(answer)],
  ["a quiz answer is marked", quizMarked > 0],
  ["a question about the note is answered", asked.trim().length > 0],
  ["desktop notes: one added, one linked", opened === "1 note added, 1 updated."],
  ["the desktop's title edit arrived", listed.includes("Roof leak (edited on the desktop)")],
  ["the desktop-only note is listed", listed.includes("Board meeting")],
  ["opening the files again changes nothing", /No new notes/.test(again)],
  ["saved back as the desktop's note", /marshmemos_id: 42/.test(back.markdown)],
  ["saved back under the desktop's file name", /\(42\)\.md$/.test(back.name)],
  [
    "a note left processing is finished when the app opens again",
    resumed.status === "ready" && /roof/i.test(resumed.transcript) && resumed.body.length > 0,
  ],
  [`the English memo was heard as English (${heard[0] ?? "nothing"})`, heard[0] === "en"],
  [
    `a German memo is transcribed in German, unasked (heard ${heard.join(", ") || "nothing"})`,
    heard.includes("de") && /dienstag|dachdecker|wohnung/i.test(germanTranscript),
  ],
  ["the voice keyboard types what's said", /roof/i.test(keyboardTyped)],
  ["dictation for the iPhone keyboard writes out what's said", /roof/i.test(dictated)],
  [
    "Settings opens on its own and saves from its top bar",
    settingsAlone && savedLanguage === "de" && backHome,
  ],
  [
    "the Voice note shortcut opens the app recording, once",
    fromShortcut && !shortcutUrl.includes("start="),
  ],
  ["transcript mentions the roofing company", /roof/i.test(transcript)],
  ["notes mention Tuesday", /tuesday/i.test(notes)],
  ["checklist items show as boxes", !notes.includes("[ ]")],
  ["export uses web ids", /marshmemos_web_id: \d+/.test(file.markdown)],
  ["export file name", /\(w\d+\)\.md$/.test(file.name)],
  [`nothing sent to other hosts (${[...thirdParty].join(", ") || "none"})`, thirdParty.size === 0],
]);
