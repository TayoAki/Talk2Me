// Shared by the end-to-end tests: a Chromium whose fake microphone plays a
// WAV file, Marshmemos Web pointed at the test AI endpoint, and helpers to wait
// for a note and export it.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

// Playwright may be installed globally rather than in this package.
const { chromium } = createRequire(import.meta.url)("playwright");

export const base = process.env.MARSHMEMOS_WEB_URL ?? "http://localhost:5174";

/**
 * Starts the browser. With `fakeMicrophone`, Chromium's microphone plays that
 * WAV file; without it, the real (PulseAudio) microphone is used. Chromium's
 * fake devices also replace shared tab audio, so meetings need the real one.
 */
export async function launch({ fakeMicrophone, headed = false, args = [] } = {}) {
  const browser = await chromium.launch({
    // The full browser rather than the headless shell. Headless Chromium plays
    // no sound, so a shared tab is silent: meetings run headed (under Xvfb).
    channel: "chromium",
    headless: !headed,
    args: [
      ...(fakeMicrophone
        ? [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            `--use-file-for-fake-audio-capture=${fakeMicrophone}%noloop`,
          ]
        : []),
      "--autoplay-policy=no-user-gesture-required",
      ...args,
    ],
  });
  const context = await browser.newContext({
    viewport: { width: 420, height: 860 },
    deviceScaleFactor: 2,
    acceptDownloads: true,
  });
  await context.grantPermissions(["microphone"], { origin: base });
  await context.addInitScript(() => {
    if (location.port !== "5174") return;
    localStorage.setItem(
      "marshmemos-web.llm",
      JSON.stringify({ baseUrl: `${location.origin}/test-llm/v1`, model: "local", apiKey: "" }),
    );
  });
  // Marshmemos Web promises nothing leaves the device but the transcript's text,
  // sent to the AI endpoint the person chose: record any other host.
  const thirdParty = new Set();
  context.on("request", (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && !["localhost", "127.0.0.1"].includes(url.hostname)) {
      thirdParty.add(url.hostname);
    }
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("page error:", e.message));
  if (process.env.DEBUG) page.on("console", (m) => console.log(`console.${m.type()}: ${m.text()}`));
  return { browser, context, page, thirdParty };
}

/** Waits for the open note to be written (or to fail) and returns its parts. */
export async function waitForNote(page, shots, name) {
  const started = Date.now();
  const progress = setInterval(async () => {
    const stage = await page
      .locator("main")
      .innerText()
      .catch(() => "");
    console.log(
      `[${((Date.now() - started) / 1000).toFixed(0)}s] ${stage.replace(/\s+/g, " ").slice(-160)}`,
    );
  }, 15_000);
  await page
    .locator(".prose-note")
    .or(page.getByText(/^Failed:/))
    .first()
    .waitFor({ timeout: 600_000 })
    .finally(() => clearInterval(progress));
  const failure = page.getByText(/^Failed:/);
  if (await failure.count()) {
    await page.screenshot({ path: `${shots}/${name}-failed.png`, fullPage: true });
    throw new Error(await failure.innerText());
  }
  console.log(`notes written in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  const title = await page.locator("h2").first().innerText();
  const notes = await page.locator(".prose-note").first().innerText();
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Transcript", exact: true }).click();
  // A meeting's rows read back as "[mm:ss] Speaker: text"; a voice note's as text.
  const rows = page.locator("[data-transcript] li");
  const transcript = (await rows.count())
    ? (
        await rows.evaluateAll((items) =>
          items.map(
            (li) =>
              `[${li.querySelector("button").innerText}] ${li.querySelector("span").innerText}`,
          ),
        )
      ).join("\n")
    : await page.locator("[data-transcript]").innerText();
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  console.log(`title: ${title}\n--- notes ---\n${notes}\n--- transcript ---\n${transcript}`);
  return { title, notes, transcript };
}

/** Downloads the open note and returns its file name and Markdown. */
export async function download(page) {
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download/ }).click();
  const file = await event;
  return { name: file.suggestedFilename(), markdown: readFileSync(await file.path(), "utf8") };
}

/** Prints each check and exits non-zero if any failed. */
export async function report(browser, checks) {
  let failed = 0;
  for (const [name, ok] of checks) {
    console.log(`${ok ? "PASS" : "FAIL"}: ${name}`);
    if (!ok) failed++;
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
}
