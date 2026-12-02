// The Chrome and Edge extension end to end, loaded unpacked in Chromium:
// meeting notes from a tab with no share picker and no bot (the tab's sound
// is Others, the microphone is You), and dictation into a text box on another
// site. Like the meeting test it needs a real PulseAudio microphone and runs
// headed (xvfb-run), with the stub AI endpoint served on :5174.
//   bun run build:extension
//   xvfb-run -a node tests/e2e-extension.mjs me.wav others.wav [screenshot-dir]
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { report, waitForNote } from "./helpers.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const [me, others, shots = "."] = process.argv.slice(2);
if (!me || !others) {
  console.error("usage: node tests/e2e-extension.mjs me.wav others.wav [screenshot-dir]");
  process.exit(2);
}

const dir = resolve("dist-extension");
// The speech model, served from the extension itself so nothing is fetched.
if (existsSync("public/models")) cpSync("public/models", join(dir, "models"), { recursive: true });
// Chrome names an unpacked extension after its folder: the first 32 hex
// digits of the path's SHA-256, written with the letters a to p.
const id = [...createHash("sha256").update(dir).digest("hex").slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join("");

// A "meeting" that plays the others' voices, and a site with a text box.
const site = createServer((req, res) => {
  if (req.url === "/others.wav") {
    res.writeHead(200, { "Content-Type": "audio/wav" });
    res.end(readFileSync(others));
  } else if (req.url === "/meeting") {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end('<title>Team call</title><audio id="voices" src="/others.wav"></audio>');
  } else {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end('<title>Reply</title><textarea aria-label="Reply" rows="6" cols="60"></textarea>');
  }
}).listen(5176);

const micSink = process.env.MARSHMEMOS_TEST_MIC_SINK ?? "micsink";
const speak = (wav) =>
  new Promise((done, fail) =>
    spawn("paplay", ["-d", micSink, wav], { stdio: "inherit" })
      .on("exit", (code) => (code === 0 ? done() : fail(new Error(`paplay exited ${code}`))))
      .on("error", fail),
  );

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "marshmemos-")), {
  channel: "chromium",
  headless: false,
  viewport: { width: 1000, height: 760 },
  args: [
    `--disable-extensions-except=${dir}`,
    `--load-extension=${dir}`,
    // Tests can't click the toolbar button, which is what lets the extension
    // capture a tab; this stands in for it.
    `--allowlisted-extension-id=${id}`,
    // Accepts microphone prompts without touching tab capture, which the
    // fake-UI flag breaks.
    "--auto-accept-camera-and-microphone-capture",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
const extension = new URL(worker.url()).host;
console.log(`extension ${extension}${extension === id ? "" : ` (expected ${id})`}`);
await worker.evaluate(() => self.useTestModels("/models/"));
// The stub AI endpoint, as Settings would save it.
const setup = await context.newPage();
await setup.goto(`chrome-extension://${extension}/popup.html`);
await setup.evaluate(() =>
  localStorage.setItem(
    "marshmemos-web.llm",
    JSON.stringify({ baseUrl: "http://localhost:5174/test-llm/v1", model: "local", apiKey: "" }),
  ),
);
const popupButtons = await setup.getByRole("button").allInnerTexts();
await setup.close();
const tabOf = (url) =>
  worker.evaluate(async (u) => (await chrome.tabs.query({ url: u }))[0].id, url);

// Meeting notes from the call's tab.
const call = await context.newPage();
await call.goto("http://localhost:5176/meeting");
const opened = context.waitForEvent("page", { predicate: (p) => p.url().includes("/index.html") });
await worker.evaluate(
  (tab) => self.startMeeting(tab),
  await tabOf("http://localhost:5176/meeting"),
);
const app = await opened;
app.on("console", (m) => process.env.DEBUG && console.log(`app: ${m.text()}`));
await app
  .getByText("Recording a meeting")
  .waitFor({ timeout: 30_000 })
  .catch(async (e) => {
    console.log(`app page: ${app.url()}\n${await app.locator("body").innerText()}`);
    await app.screenshot({ path: `${shots}/extension-meeting-failed.png` });
    throw e;
  });
await app.waitForTimeout(1_000);
await speak(me);
await app.waitForTimeout(1_000);
await call.evaluate(() => document.getElementById("voices").play());
await app.waitForTimeout(4_000);
const othersMeter = await app.getByText("Others", { exact: true }).count();
await app.screenshot({ path: `${shots}/extension-meeting-recording.png` });
await call.waitForFunction(() => document.getElementById("voices").ended, null, {
  timeout: 30_000,
});
await app.waitForTimeout(1_000);
await app.getByRole("button", { name: /Stop and write notes/ }).click();
const { notes, transcript } = await waitForNote(app, shots, "extension-meeting-note");
const line = (pattern) => transcript.split("\n").find((l) => pattern.test(l)) ?? "";

// Dictation into a text box on another site.
const form = await context.newPage();
await form.goto("http://localhost:5176/form");
await form.getByLabel("Reply").click();
const formTab = await tabOf("http://localhost:5176/form");
await worker.evaluate((tab) => self.toggleDictation(tab), formTab);
const listening = await form
  .getByText(/Listening/)
  .waitFor({ timeout: 30_000 })
  .then(
    () => true,
    () => false,
  );
await form.screenshot({ path: `${shots}/extension-dictation-listening.png` });
await form.waitForTimeout(500);
await speak(me);
await form.waitForTimeout(500);
await worker.evaluate((tab) => self.toggleDictation(tab), formTab);
const typed = await form
  .waitForFunction(() => document.querySelector("textarea").value.trim().length > 0, null, {
    timeout: 300_000,
  })
  .then(() => form.getByLabel("Reply").inputValue())
  .catch(() => "");
await form.screenshot({ path: `${shots}/extension-dictation-typed.png` });
console.log(`--- meeting transcript ---\n${transcript}\n--- dictated ---\n${typed}`);
site.close();

await report(context, [
  ["the toolbar menu offers meeting notes and dictation", popupButtons.length === 3],
  ["meeting notes start on the call's tab with no share picker", othersMeter > 0],
  ["your words are labelled You", /You:/.test(line(/newsletter/i))],
  ["the call's words are labelled Others", /Others:/.test(line(/budget/i))],
  ["notes mention the budget review", /budget/i.test(notes)],
  ["dictation shows it's listening in the page", listening],
  ["dictation types what was said into the text box", /newsletter/i.test(typed)],
]);
