// A voice note end to end in a real browser: Chromium's fake microphone plays
// a spoken memo, Talk2Me Web records it, transcribes it on the device with
// Whisper, writes the note with the AI endpoint, and exports Markdown.
//
// Needs the app served on :5174 (`bun run dev`, or `bun run build` and
// `bunx vite preview`) with TALK2ME_TEST_LLM set to an OpenAI-compatible
// server and the Whisper files in public/models (see web/README.md):
//   node tests/e2e.mjs memo.wav [screenshot-dir]
// The memo should ask to call the roofing company on Tuesday.
import { writeFileSync } from "node:fs";
import { base, download, launch, report, waitForNote } from "./helpers.mjs";

const [speech, shots = "."] = process.argv.slice(2);
if (!speech) {
  console.error("usage: node tests/e2e.mjs memo.wav [screenshot-dir]");
  process.exit(2);
}

const { browser, page, thirdParty } = await launch({ fakeMicrophone: speech });
await page.goto(`${base}/?models=/models/`);
await page.getByRole("button", { name: /Voice note/ }).click();
await page.getByText("Recording a voice note").waitFor();
await page.waitForTimeout(11_000);
await page.screenshot({ path: `${shots}/web-recording.png` });
await page.getByRole("button", { name: /Stop and write notes/ }).click();

const { notes, transcript } = await waitForNote(page, shots, "web-note");
const file = await download(page);
// Kept for checking how the desktop app reads it.
writeFileSync(`${shots}/${file.name}`, file.markdown);
console.log(`--- exported ${file.name} ---\n${file.markdown.slice(0, 220)}`);

await report(browser, [
  ["transcript mentions the roofing company", /roof/i.test(transcript)],
  ["notes mention Tuesday", /tuesday/i.test(notes)],
  ["checklist items show as boxes", !notes.includes("[ ]")],
  ["export uses web ids", /talk2me_web_id: \d+/.test(file.markdown)],
  ["export file name", /\(w\d+\)\.md$/.test(file.name)],
  [`nothing sent to other hosts (${[...thirdParty].join(", ") || "none"})`, thirdParty.size === 0],
]);
