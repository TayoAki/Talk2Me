// Meeting notes end to end without a bot: a second tab stands in for the
// meeting and plays the other people's voices, Marshmemos Web records that tab's
// audio plus the microphone, and the transcript must tell You from Others
// before the notes are written.
//
// Chromium's fake devices would replace the tab's audio, so this uses a real
// PulseAudio microphone: a null sink whose monitor is the default source
// (see web/README.md); "you" speak by playing a file into that sink. And
// headless Chromium plays no sound, so this runs headed: use xvfb-run.
//   node tests/e2e-meeting.mjs me.wav others.wav [screenshot-dir]
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { base, download, launch, report, waitForNote } from "./helpers.mjs";

const [me, others, shots = "."] = process.argv.slice(2);
if (!me || !others) {
  console.error("usage: node tests/e2e-meeting.mjs me.wav others.wav [screenshot-dir]");
  process.exit(2);
}

// The "meeting": a page whose title the browser's share picker selects.
const meeting = createServer((req, res) => {
  if (req.url === "/others.wav") {
    res.writeHead(200, { "Content-Type": "audio/wav" });
    res.end(readFileSync(others));
  } else {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end('<title>Fake meeting</title><audio id="voices" src="/others.wav"></audio>');
  }
}).listen(5175);

const micSink = process.env.MARSHMEMOS_TEST_MIC_SINK ?? "micsink";
const speak = (wav) =>
  new Promise((resolve, reject) =>
    spawn("paplay", ["-d", micSink, wav], { stdio: "inherit" })
      .on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`paplay exited ${code}`))))
      .on("error", reject),
  );

const { browser, context, page, thirdParty } = await launch({
  headed: true,
  args: ["--auto-select-tab-capture-source-by-title=Fake meeting"],
});
await context.grantPermissions(["microphone"], { origin: base });
const call = await context.newPage();
await call.goto("http://localhost:5175/");

await page.bringToFront();
await page.goto(`${base}/?models=/models/`);
await page.getByRole("button", { name: /Meeting notes/ }).click();
await page.getByText("Recording a meeting").waitFor();
// You speak first; then the others speak in the meeting tab.
await page.waitForTimeout(1_000);
await speak(me);
await page.waitForTimeout(1_000);
await call.evaluate(() => document.getElementById("voices").play());
await page.waitForTimeout(4_000);
await page.screenshot({ path: `${shots}/web-meeting-recording.png` });
const othersMeter = await page.getByText("Others").count();
await call.waitForFunction(() => document.getElementById("voices").ended, null, {
  timeout: 30_000,
});
await page.waitForTimeout(1_000);
await page.getByRole("button", { name: /Stop and write notes/ }).click();

const { notes, transcript } = await waitForNote(page, shots, "web-meeting-note");
const file = await download(page);
meeting.close();

const line = (pattern) => transcript.split("\n").find((l) => pattern.test(l)) ?? "";
const seconds = (l) => {
  const [, m, s] = /^\[(\d+):(\d+)\]/.exec(l) ?? [, "0", "0"];
  return Number(m) * 60 + Number(s);
};
await report(browser, [
  ["the meeting tab's audio was recorded", othersMeter > 0],
  ["your words are labelled You", /You:/.test(line(/newsletter/i))],
  ["the meeting's words are labelled Others", /Others:/.test(line(/budget/i))],
  [
    "the others spoke after you, by the transcript's times",
    seconds(line(/budget/i)) >= seconds(line(/newsletter/i)) + 4,
  ],
  ["notes mention the budget review", /budget/i.test(notes)],
  ["notes mention the newsletter", /newsletter/i.test(notes)],
  ["export is a meeting", /kind: meeting/.test(file.markdown)],
  [`nothing sent to other hosts (${[...thirdParty].join(", ") || "none"})`, thirdParty.size === 0],
]);
