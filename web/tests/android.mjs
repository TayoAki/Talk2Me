// The Android app end to end in an emulator: it launches, its notes logic
// loads, and a voice note spoken into the phone's microphone is transcribed
// on the phone. The emulator's microphone is the computer's default
// PulseAudio source, so "speaking" is playing a file into the sink that feeds
// it (see web/README.md).
//   node tests/android.mjs memo.wav [screenshot-dir]
// with the debug APK installed and adb connected to one device.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const { _android } = createRequire(import.meta.url)("playwright");
const [memo, shots = "."] = process.argv.slice(2);
const app = "com.talk2me.notes";
const micSink = process.env.TALK2ME_TEST_MIC_SINK ?? "micsink";

const speak = (wav) =>
  new Promise((resolve, reject) =>
    spawn("paplay", ["-d", micSink, wav], { stdio: "inherit" })
      .on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`paplay exited ${code}`))))
      .on("error", reject),
  );

const [device] = await _android.devices();
console.log(`device: ${device.model()} (${device.serial()})`);
await device.shell(`pm grant ${app} android.permission.RECORD_AUDIO`);
await device.shell("logcat -c");
await device.shell(`am start -n ${app}/.MainActivity`);
const webview = await device.webView({ pkg: app }, { timeout: 120_000 });
const page = await webview.page();
page.on("console", (m) => console.log(`console.${m.type()}: ${m.text()}`));

await page.getByText("Voice note").first().waitFor({ timeout: 60_000 });
const ready = await (async () => {
  for (let i = 0; i < 30; i++) {
    const log = (await device.shell("logcat -d -s Capacitor/Console")).toString();
    const line = log.split("\n").find((l) => l.includes("Talk2Me ready"));
    if (line) return line.trim();
    await page.waitForTimeout(1000);
  }
  return "";
})();
console.log(`log: ${ready}`);
const meetingHint = await page.getByText(/Needs Chrome or Edge on a computer/).count();
await device.screenshot({ path: `${shots}/android-launch.png` });

await page.getByRole("button", { name: /Voice note/ }).click();
const recording = await page
  .getByText("Recording a voice note")
  .waitFor({ timeout: 20_000 })
  .then(
    () => true,
    () => false,
  );
const startError = await page
  .getByText(/Couldn't start recording/)
  .innerText()
  .catch(() => "");
if (startError) console.log(startError);
let transcript = "";
if (recording) {
  await page.waitForTimeout(1_500);
  await speak(memo);
  await page.waitForTimeout(1_500);
  await device.screenshot({ path: `${shots}/android-recording.png` });
  await page.getByRole("button", { name: /Stop and write notes/ }).click();
  // No AI endpoint is set, so the note is done once it's transcribed.
  const tab = page.getByRole("button", { name: "Transcript", exact: true });
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  const done = await page
    .locator("pre")
    .filter({ hasText: /roof/i })
    .or(page.getByText(/^Failed:/))
    .first()
    .waitFor({ timeout: 600_000 })
    .then(
      () => true,
      () => false,
    );
  transcript = await page
    .locator("pre")
    .innerText()
    .catch(() => "");
  const failure = await page
    .getByText(/^Failed:/)
    .innerText()
    .catch(() => "");
  console.log(
    `transcript (${done ? "done" : "timed out"}): ${transcript}${failure ? ` | ${failure}` : ""}`,
  );
  await device.screenshot({ path: `${shots}/android-note.png` });
}

const checks = [
  ["the app shows Talk2Me", true],
  ["its notes logic and store loaded", /notes logic ok/.test(ready)],
  ["meeting mode points phones to a computer", meetingHint > 0],
  ["the microphone opens", recording],
  ["the phone transcribed the voice note", /roof/i.test(transcript)],
];
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}`);
  if (!ok) failed++;
}
await device.close();
process.exit(failed ? 1 : 0);
