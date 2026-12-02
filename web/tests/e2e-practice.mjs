// Practice end to end with Chromium's fake camera: the path opens on lesson
// 1, its baseline records (on a fast test clock, so 90 s takes 3 s), seals,
// and lesson 2 waits for tomorrow; a take interrupted under a minute gets one
// technical retake and is kept.
//   node tests/e2e-practice.mjs [screenshot-dir]
import { base, launch } from "./helpers.mjs";

const shots = process.argv[2] ?? ".";
const checks = [];
const check = (name, ok) => checks.push([name, ok]);

const start = async ({ dayOffset = 0, context: existing } = {}) => {
  const { browser, context, page } = existing
    ? { ...existing, page: await existing.context.newPage() }
    : await launch({
        args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
      });
  await context.grantPermissions(["camera", "microphone"], { origin: base });
  await page.addInitScript((offset) => {
    localStorage.setItem("marshmemos.practice.testClock", "fast");
    localStorage.setItem("marshmemos.practice.testDayOffset", String(offset));
  }, dayOffset);
  await page.goto(base);
  await page.getByRole("tab", { name: "Practice" }).click();
  await page.locator("[data-practice]").waitFor();
  return { browser, context, page };
};

/** Whether `lesson` shows `expected` on the path, within a few seconds. */
const shows = (page, lesson, expected) =>
  page
    .locator(`[data-lesson="${lesson}"][data-state="${expected}"]`)
    .waitFor({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
const streakIs = (page, n) =>
  page
    .locator(`[data-streak="${n}"]`)
    .waitFor({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
const videos = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("marshmemos-practice");
        open.onsuccess = () => {
          const tx = open.result.transaction(["videos", "video_files"]);
          const get = tx.objectStore("videos").getAll();
          get.onsuccess = () => {
            const list = get.result;
            let left = list.length;
            if (!left) resolve(list);
            for (const v of list) {
              const file = tx.objectStore("video_files").get(v.id);
              file.onsuccess = () => {
                v.bytes = file.result?.size ?? 0;
                if (--left === 0) resolve(list);
              };
            }
          };
          get.onerror = () => reject(get.error);
        };
        open.onerror = () => reject(open.error);
      }),
  );

// Day 1: the baseline.
const first = await start();
let { page } = first;
check("lesson 1 opens first", await shows(page, 1, "opens_now"));
check("lesson 2 waits for lesson 1", await shows(page, 2, "locked"));
check("no streak yet", await streakIs(page, 0));
await page.screenshot({ path: `${shots}/practice-path.png` });
await page.getByRole("button", { name: "Start" }).click();
await page.locator("video").waitFor();
check(
  "the framing outline is head and shoulders",
  (await page.locator('[data-framing="head_and_shoulders"]').count()) === 1,
);
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.screenshot({ path: `${shots}/practice-baseline-setup.png` });
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator("[data-recording]").waitFor();
check(
  "Stop waits for the first minute",
  await page.getByRole("button", { name: "Stop" }).isDisabled(),
);
await page.screenshot({ path: `${shots}/practice-baseline-recording.png` });
await page.locator("[data-sealed]").waitFor({ timeout: 20_000 });
await page.screenshot({ path: `${shots}/practice-baseline-sealed.png` });
const saved = await videos(page);
check(
  "one complete, sealed baseline is saved with video in it",
  saved.length === 1 &&
    saved[0].status === "complete" &&
    saved[0].sealed &&
    saved[0].kind === "baseline" &&
    saved[0].bytes > 10_000,
);
await page.getByRole("button", { name: "Back to lessons" }).click();
check("lesson 1 is done", await shows(page, 1, "done"));
check("lesson 2 opens tomorrow", await shows(page, 2, "opens_tomorrow"));
check("the streak is 1", await streakIs(page, 1));
check(
  "Today says lesson 2 opens tomorrow",
  (await page.locator("[data-opens-tomorrow]").count()) === 1,
);

// Day 2: lesson 2 is open, and the streak waits for today.
const second = await start({ dayOffset: 1, context: first });
page = second.page;
check("next day, lesson 2 is open", await shows(page, 2, "opens_now"));
check("and lesson 3 still waits", await shows(page, 3, "locked"));
check("the streak holds at 1 until today counts", await streakIs(page, 1));
await first.browser.close();

// A take cut short (the app goes to the background) gets one retake.
const fresh = await start();
page = fresh.page;
await page.getByRole("button", { name: "Start" }).click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator("[data-recording]").waitFor();
await page.waitForTimeout(500);
await page.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
});
await page.locator("[data-short]").waitFor({ timeout: 10_000 });
await page.screenshot({ path: `${shots}/practice-baseline-short.png` });
check(
  "an interrupted take offers the retake",
  await page.getByRole("button", { name: "Record again" }).isEnabled(),
);
await page.getByRole("button", { name: "Record again" }).click();
await page.locator("[data-sealed]").waitFor({ timeout: 20_000 });
const both = await videos(page);
check(
  "the unfinished take is kept and the retake is the baseline",
  both.length === 2 &&
    both.some((v) => v.status === "partial") &&
    both.some((v) => v.status === "complete" && v.retake),
);
await fresh.browser.close();

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}`);
  if (!ok) failed++;
}
process.exit(failed ? 1 : 0);
