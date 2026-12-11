// Practice syncing between two devices through a shared folder: two browser
// contexts with their own storage stand in for the Mac and the iPhone, and
// the folder is kept here, in memory (?syncFolder=test). One device records
// a baseline and a spark; the other takes them in, adds its own spark, and a
// deletion on one device reaches the other.
//   node tests/e2e-practice-sync.mjs [screenshot-dir]
import { base, launch } from "./helpers.mjs";

const shots = process.argv[2] ?? ".";
const checks = [];
const check = (name, ok) => checks.push([name, ok]);

/** The shared folder: path → base64 contents. */
const folder = new Map();
const bridge = {
  __practiceSyncList: (dir) => {
    const prefix = `${dir.replace(/\/$/, "")}/`;
    const names = new Set();
    for (const path of folder.keys()) {
      if (path.startsWith(prefix)) names.add(path.slice(prefix.length).split("/")[0]);
    }
    return [...names];
  },
  __practiceSyncRead: (path) => folder.get(path) ?? null,
  __practiceSyncWrite: (path, data) => {
    folder.set(path, data);
  },
};

async function device({ onboard = true } = {}) {
  const { browser, context } = await launch({
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  });
  await context.grantPermissions(["camera", "microphone"], { origin: base });
  for (const [name, fn] of Object.entries(bridge)) await context.exposeFunction(name, fn);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(`page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && console.error(`console: ${m.text()}`));
  await page.addInitScript(() => localStorage.setItem("marshmemos.practice.testClock", "fast"));
  await page.goto(`${base}?syncFolder=test`);
  await page.getByRole("tab", { name: "Practice" }).click();
  if (onboard) {
    await page.getByRole("button", { name: "Speak with more confidence" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Start practising" }).click();
  }
  await page.locator("[data-practice]").waitFor({ timeout: 30_000 });
  return { browser, page };
}
const tab = async (page, name) => {
  await page.locator(`[data-tab="${name}"]`).click();
  await page.locator(`[data-practice-tab="${name}"]`).waitFor();
};
const syncNow = async (page) => {
  await tab(page, "settings");
  await page.locator('[data-sync="on"]').waitFor();
  const before = await page.evaluate(() => localStorage.getItem("marshmemos.practice.lastSync"));
  await page.getByRole("button", { name: "Sync now" }).click();
  await page.waitForFunction(
    (was) => localStorage.getItem("marshmemos.practice.lastSync") !== was,
    before,
    { timeout: 30_000 },
  );
  await page.getByRole("button", { name: "Sync now" }).waitFor();
  return page.locator("[data-sync-status]").innerText();
};
const addSpark = async (page, text) => {
  await tab(page, "today");
  await page.locator("[data-today] [data-add-spark]").click();
  await page.locator("[data-spark-form]").waitFor();
  await page.getByLabel("What happened?").fill(text);
  await page.getByRole("button", { name: "Keep this spark" }).click();
  await page.locator("[data-sparks]").waitFor();
};
const sparkTexts = async (page, expected) => {
  await tab(page, "sparks");
  await page.locator("[data-sparks], [data-empty='sparks']").first().waitFor();
  if (expected !== undefined) {
    await page
      .locator(`[data-sparks="${expected}"]`)
      .waitFor({ timeout: 5_000 })
      .catch(() => undefined);
  }
  return page.locator("[data-sparks] li").allInnerTexts();
};

// The first device: a baseline and a spark, then a sync.
const mac = await device();
await mac.page.getByRole("button", { name: "Start", exact: true }).click();
await mac.page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await mac.page.getByRole("button", { name: "Start recording" }).click();
await mac.page.locator("[data-sealed]").waitFor({ timeout: 20_000 });
await mac.page.getByRole("button", { name: "Back to lessons" }).click();
await addSpark(mac.page, "Spark from the first device");
check(
  "a device with no other yet says so",
  (await syncNow(mac.page)).includes("no other device has synced here yet"),
);
check(
  "its records and its recording are in the folder",
  [...folder.keys()].some((p) => p.startsWith("devices/")) &&
    [...folder.keys()].filter((p) => p.startsWith("files/")).length === 1,
);

// The second device takes them in, by itself on opening Practice: onboarding
// done on the first device counts here too.
const phone = await device({ onboard: false });
check("opening Practice on the second device syncs, onboarding included", true);
const status = await syncNow(phone.page);
check("the second device syncs with the first", status.includes("Synced with Browser"));
await tab(phone.page, "today");
check(
  "lesson 1 is done there too, and lesson 2 waits for tomorrow",
  (await phone.page.locator('[data-lesson="1"][data-state="done"]').count()) === 1 &&
    (await phone.page.locator('[data-lesson="2"][data-state="opens_tomorrow"]').count()) === 1,
);
await tab(phone.page, "library");
await phone.page.locator("[data-library], [data-empty='library']").first().waitFor();
check(
  "the baseline recording came across, still sealed",
  (await phone.page.locator('[data-video][data-kind="baseline"]').count()) === 1 &&
    (await phone.page.locator("[data-sealed]").count()) === 1,
);
check(
  "and the spark",
  (await sparkTexts(phone.page, 1)).some((t) => t.includes("Spark from the first device")),
);
await phone.page.screenshot({ path: `${shots}/practice-sync-phone.png`, fullPage: true });

// The second device adds a spark; the first takes it in.
await addSpark(phone.page, "Spark from the second device");
await syncNow(phone.page);
await syncNow(mac.page);
const macSparks = await sparkTexts(mac.page, 2);
check(
  "a spark added on the second device reaches the first, and nothing doubles",
  macSparks.length === 2 && macSparks.some((t) => t.includes("Spark from the second device")),
);

// A deletion on the first device reaches the second, and doesn't come back.
await mac.page
  .locator("[data-sparks] li", { hasText: "first device" })
  .getByLabel("Delete spark")
  .click();
await mac.page.getByRole("button", { name: "Delete", exact: true }).click();
await syncNow(mac.page);
await syncNow(phone.page);
const phoneSparks = await sparkTexts(phone.page, 1);
check(
  "a spark deleted on one device is deleted on the other",
  phoneSparks.length === 1 && phoneSparks[0].includes("second device"),
);
await syncNow(mac.page);
check("and it doesn't come back", (await sparkTexts(mac.page, 1)).length === 1);
await tab(mac.page, "settings");
await mac.page.screenshot({ path: `${shots}/practice-sync-settings.png`, fullPage: true });

await mac.browser.close();
await phone.browser.close();

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}`);
  if (!ok) failed++;
}
process.exit(failed ? 1 : 0);
