// The Android app end to end in an emulator: it launches, its notes logic
// loads, the phone's microphone opens and records, a spoken memo, added with
// "Import a recording", is transcribed on the phone, the icon's Voice note
// shortcut starts a recording, and the voice keyboard types a spoken memo. (CI's emulator can't
// reach the machine's sound system, so its microphone hears silence; the memo
// goes in as a file instead.)
//   node tests/android.mjs memo.wav [screenshot-dir]
// with the debug APK installed and adb connected to one device.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const { _android } = createRequire(import.meta.url)("playwright");
const [memo, shots = "."] = process.argv.slice(2);
const app = "com.marshmemos.notes";

const [device] = await _android.devices();
console.log(`device: ${device.model()} (${device.serial()})`);
await device.shell(`pm grant ${app} android.permission.RECORD_AUDIO`);
await device.shell("logcat -c");
// Opens the app (again, if it closed) and returns its web page. `fresh`
// restarts it, for when its web view died but the app is still running.
const open = async (fresh = false) => {
  if (fresh) await device.shell(`am force-stop ${app}`);
  await device.shell(`am start -n ${app}/.MainActivity`);
  const webview = await device.webView({ pkg: app }, { timeout: 120_000 });
  const page = await webview.page();
  page.on("console", (m) => console.log(`console.${m.type()}: ${m.text()}`));
  await page.getByText("Voice note").first().waitFor({ timeout: 60_000 });
  return page;
};
let page = await open();
const ready = await (async () => {
  for (let i = 0; i < 30; i++) {
    const log = (await device.shell("logcat -d -s Capacitor/Console")).toString();
    const line = log.split("\n").find((l) => l.includes("Marshmemos ready"));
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
let recorded = recording;
if (recording) {
  try {
    await page.waitForTimeout(2_000);
    await device.screenshot({ path: `${shots}/android-recording.png` });
    await page.getByRole("button", { name: /Discard/ }).click();
  } catch (e) {
    // The app's page went away while recording: note it, and carry on.
    console.log(`recording failed: ${e.message.split("\n")[0]}`);
    recorded = false;
  }
}
if (page.isClosed()) page = await open();

// A spoken memo, as a file, transcribed on the phone.
await page.locator('input[type="file"][accept^="audio"]').setInputFiles({
  name: "memo.wav",
  mimeType: "audio/wav",
  buffer: readFileSync(memo),
});
// No AI endpoint is set, so the note is done once it's transcribed.
const transcribed = async () => {
  const tab = page.getByRole("button", { name: "Transcript", exact: true });
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  return page
    .locator("[data-transcript]")
    .filter({ hasText: /roof/i })
    .or(page.getByText(/^Failed:/))
    .first()
    .waitFor({ timeout: 900_000 })
    .then(
      () => true,
      () => false,
    );
};
const alive = () => (page.isClosed() ? false : page.evaluate(() => true).catch(() => false));
let done = await transcribed();
// The emulated phone sometimes closes the app while the speech model runs.
// The app picks the note up again when it reopens, as on a real phone.
let reopened = 0;
while (!done && !(await alive()) && reopened < 2) {
  reopened++;
  const crash = (await device.shell("logcat -d -b crash")).toString();
  const kills = (await device.shell("logcat -d"))
    .toString()
    .split("\n")
    .filter((l) =>
      /lowmemorykiller|am_kill|Killing \d+:|chromium.*(crash|fatal)|renderer.*(gone|crash)/i.test(
        l,
      ),
    )
    .slice(-20)
    .join("\n");
  writeFileSync(`${shots}/android-crash-${reopened}.txt`, `${crash}\n--- kills ---\n${kills}\n`);
  console.log(
    `the app closed while transcribing (${reopened}); reopening it\n${kills.slice(-1500)}`,
  );
  page = await open(true);
  await page.locator("ul li button").first().click();
  done = await transcribed();
}
const transcript = await page
  .locator("[data-transcript]")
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

// The app icon's "Voice note" shortcut: Android lists it for the app, and
// opening it starts a recording in the open app.
const shortcuts = (await device.shell("dumpsys shortcut")).toString();
const listed = new RegExp(`${app}[\\s\\S]*?voice`).test(shortcuts);
await device.shell(`am start -n ${app}/.MainActivity -a ${app}.VOICE_NOTE`);
if (page.isClosed()) page = await open();
const fromShortcut = await page
  .getByText("Recording a voice note")
  .waitFor({ timeout: 30_000 })
  .then(
    () => true,
    () => false,
  );
await device.screenshot({ path: `${shots}/android-shortcut.png` });
if (fromShortcut) await page.getByRole("button", { name: /Discard/ }).click();

// The voice keyboard: chosen as the keyboard, it types what's said into the
// field in use. (The emulator's microphone hears silence, so the test hands
// it the spoken memo as a recording; it's transcribed and typed the same way.)
const keyboard = `${app}/.DictationKeyboard`;
const offered = (await device.shell("ime list -a -s")).toString().includes(keyboard);
await device.shell(`ime enable ${keyboard}`);
await device.shell(`ime set ${keyboard}`);
await device.push(readFileSync(memo), "/data/local/tmp/keyboard-test.wav");
await device.shell("chmod 644 /data/local/tmp/keyboard-test.wav");
await device.shell(`run-as ${app} mkdir -p /data/data/${app}/files`);
await device.shell(
  `run-as ${app} cp /data/local/tmp/keyboard-test.wav /data/data/${app}/files/keyboard-test.wav`,
);
if (page.isClosed()) page = await open();
const allNotes = page.getByRole("button", { name: /All notes/ });
if (await allNotes.isVisible().catch(() => false)) await allNotes.click();
const search = page.getByPlaceholder("Search notes");
await search.click();
for (let i = 0; i < 20; i++) {
  if (/mInputShown=true/.test((await device.shell("dumpsys input_method")).toString())) break;
  await page.waitForTimeout(1000);
}
await page.waitForTimeout(3000);
await device.shell(`am broadcast -p ${app} -a ${app}.KEYBOARD_TEST`);
let keyboardTyped = "";
for (let i = 0; i < 120 && !/roof/i.test(keyboardTyped); i++) {
  await page.waitForTimeout(2000);
  keyboardTyped = await search.inputValue().catch(() => "");
}
console.log(`keyboard typed: ${keyboardTyped}`);
await device.screenshot({ path: `${shots}/android-keyboard.png` });

const checks = [
  ["the app starts", true],
  ["its notes logic and store loaded", /notes logic ok/.test(ready)],
  ["meeting mode points phones to a computer", meetingHint > 0],
  ["the microphone opens and records", recorded],
  ["the phone transcribed the memo itself", /roof/i.test(transcript)],
  ["the app icon offers a Voice note shortcut", listed],
  ["the Voice note shortcut starts a recording", fromShortcut],
  ["the voice keyboard is offered as a keyboard", offered],
  ["the voice keyboard types a spoken memo into the field in use", /roof/i.test(keyboardTyped)],
];
if (reopened)
  console.log(`note: the app was reopened ${reopened} time(s) before the memo was transcribed`);
let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}`);
  if (!ok) failed++;
}
await device.close();
process.exit(failed ? 1 : 0);
