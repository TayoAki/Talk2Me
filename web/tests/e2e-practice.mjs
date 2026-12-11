// Practice end to end with Chromium's fake camera: onboarding, then the path
// opens on lesson 1, its baseline records (on a fast test clock, so 90 s
// takes 3 s), seals, and lesson 2 waits for tomorrow; lessons 2 to 13 run
// their steps; sparks, the library, progress, a backup restored after
// deleting everything, and the welcome back; a take interrupted under a
// minute gets one technical retake and is kept.
//   node tests/e2e-practice.mjs [screenshot-dir]
import { statSync } from "node:fs";
import { base, launch } from "./helpers.mjs";

const shots = process.argv[2] ?? ".";
// Optional: speech full of ums, played by the fake microphone for lesson 6's
// transcript (CI makes it with espeak-ng).
const umsWav = process.argv[3];
const checks = [];
const check = (name, ok) => checks.push([name, ok]);

const start = async ({
  dayOffset = 0,
  context: existing,
  microphone,
  query = "?coachModels=/models/coach/",
} = {}) => {
  const { browser, context, page } = existing
    ? { ...existing, page: await existing.context.newPage() }
    : await launch({
        args: [
          "--use-fake-ui-for-media-stream",
          "--use-fake-device-for-media-stream",
          ...(microphone ? [`--use-file-for-fake-audio-capture=${microphone}`] : []),
        ],
      });
  await context.grantPermissions(["camera", "microphone"], { origin: base });
  await page.addInitScript((offset) => {
    localStorage.setItem("marshmemos.practice.testClock", "fast");
    localStorage.setItem("marshmemos.practice.testDayOffset", String(offset));
  }, dayOffset);
  await page.goto(`${base}${query}`);
  await page.getByRole("tab", { name: "Practice" }).click();
  await page.locator("[data-practice], [data-onboarding]").first().waitFor();
  return { browser, context, page };
};

/** Goes through onboarding: a goal, no reminder change, the privacy page. */
const onboard = async (page) => {
  await page.getByRole("button", { name: "Speak with more confidence" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.locator('[data-onboarding="time"]').waitFor();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Start practising" }).click();
  await page.locator("[data-practice]").waitFor();
};
const tab = async (page, name) => {
  await page.locator(`[data-tab="${name}"]`).click();
  await page.locator(`[data-practice-tab="${name}"]`).waitFor();
};

/** Whether `lesson` shows `expected` on the path, within a few seconds (a
 * finished track folds, so its rows are there but not shown). */
const shows = (page, lesson, expected) =>
  page
    .locator(`[data-lesson="${lesson}"][data-state="${expected}"]`)
    .waitFor({ state: "attached", timeout: 5_000 })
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

// Day 1: onboarding, then the baseline.
const first = await start();
let { page } = first;
check(
  "the first open starts with onboarding",
  await page.locator('[data-onboarding="goals"]').isVisible(),
);
await page.getByRole("button", { name: "Speak with more confidence" }).click();
await page.getByRole("button", { name: "Next" }).click();
check(
  "the browser says reminders come from the apps",
  (await page.locator('[data-reminder-note="unsupported"]').count()) === 1,
);
await page.screenshot({ path: `${shots}/practice-onboarding-time.png` });
await page.getByRole("button", { name: "Next" }).click();
await page.screenshot({ path: `${shots}/practice-onboarding-privacy.png` });
await page.getByRole("button", { name: "Start practising" }).click();
await page.locator("[data-practice]").waitFor();
check("lesson 1 opens first", await shows(page, 1, "opens_now"));
check("lesson 2 waits for lesson 1", await shows(page, 2, "locked"));
check("no streak yet", await streakIs(page, 0));
await page.screenshot({ path: `${shots}/practice-path.png` });
await page.getByRole("button", { name: "Start", exact: true }).click();
await page.locator("video").waitFor();
check(
  "the framing outline is head and shoulders",
  (await page.locator('[data-framing="head_and_shoulders"]').count()) === 1,
);
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
check(
  "a voice lesson checks the room's sound first",
  await page
    .locator('[data-ambient="quiet"], [data-ambient="noisy"]')
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false),
);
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
check(
  "and that today is done, with today ticked in the week",
  (await page.locator("[data-done-today]").count()) === 1 &&
    (await page.locator('[data-week-day="done"]').count()) === 1,
);
await page.screenshot({ path: `${shots}/practice-today-done.png` });

// Day 2: lesson 2 is open, and the streak waits for today.
const second = await start({ dayOffset: 1, context: first });
page = second.page;
check("next day, lesson 2 is open", await shows(page, 2, "opens_now"));
check("and lesson 3 still waits", await shows(page, 3, "locked"));
check("the streak holds at 1 until today counts", await streakIs(page, 1));

// Helpers for the rest of the course.
const open = async (dayOffset) => (await start({ dayOffset, context: first })).page;
const openLesson = async (p, n) => {
  await p.locator(`[data-lesson="${n}"]`).click();
  await p.locator(`[data-practice-lesson="${n}"]`).waitFor();
};
const guess = async (p, n) =>
  p
    .getByRole("radio", { name: String(n), exact: true })
    .first()
    .click();
const stepIs = (p, step) =>
  p
    .locator(`[data-step="${step}"]`)
    .waitFor({ timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
const store = (p, work, arg) =>
  p.evaluate(
    async ({ work, arg }) => {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open("marshmemos-practice");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const offset = Number(localStorage.getItem("marshmemos.practice.testDayOffset") ?? 0);
      const now = Date.now() + offset * 86_400_000;
      const today = Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / 86_400_000);
      // eslint-disable-next-line no-new-func
      return new Function("db", "today", "arg", `return (${work})(db, today, arg)`)(db, today, arg);
    },
    { work: work.toString(), arg },
  );
// Marks lessons done today (so the next opens tomorrow) without doing them.
const markDone = (p, lessons) =>
  store(
    p,
    (db, today, lessons) =>
      new Promise((resolve) => {
        const tx = db.transaction("progress", "readwrite");
        for (const lesson of lessons)
          tx.objectStore("progress").put({ lesson, opened_on: today, done_on: today });
        tx.oncomplete = resolve;
      }),
    lessons,
  );
const count = (p, storeName) =>
  store(
    p,
    (db, _today, name) =>
      new Promise((resolve) => {
        const r = db.transaction(name).objectStore(name).count();
        r.onsuccess = () => resolve(r.result);
      }),
    storeName,
  );

// Lesson 2: look back through one lens, practise with cards, compare, note.
await page.getByRole("button", { name: "Start", exact: true }).click();
await page.getByRole("button", { name: "Start the lesson" }).click();
check("lesson 2 starts with Look Back", await stepIs(page, "look"));
check(
  "Look Back offers listening only",
  (await page.locator('[role="tab"]', { hasText: "Listening only" }).count()) === 1,
);
await page.locator('[data-player="audio_only"]').waitFor();
await page.getByRole("button", { name: "Measure with the coach" }).click();
await page.locator('[data-coach="done"]').waitFor({ timeout: 60_000 });
check(
  "the coach measures the voice with nothing to download",
  (await page.locator('[data-measure="Pitch range (semitones)"]').count()) === 1,
);
await guess(page, 4);
await page.screenshot({ path: `${shots}/practice-look-back.png` });
await page.getByRole("button", { name: "Done looking" }).click();
check("then the practice", await stepIs(page, "stretch"));
check(
  "looking back unseals the baseline",
  (await videos(page)).some((v) => v.kind === "baseline" && !v.sealed),
);
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator('[data-card="0"]').waitFor();
await page.screenshot({ path: `${shots}/practice-cards.png` });
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: /Next card/ }).click();
}
await page.getByRole("button", { name: "Finish" }).click();
check("then the comparison", await stepIs(page, "compare"));
const stretchClip = (await videos(page)).find((v) => v.kind === "stretch");
check(
  "the practice clip has a mark for each of the 7 cards",
  stretchClip?.marks?.length === 7 && stretchClip.bytes > 10_000,
);
await guess(page, 7);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.locator("[data-delta]").waitFor();
check(
  "the delta shows the rating before and after",
  (await page.locator("[data-after-guess]").innerText()).trim() === "7",
);
await page.screenshot({ path: `${shots}/practice-compare.png` });
await page.getByRole("button", { name: /Write your One Thing/ }).click();
check("the skill is filled in", (await page.getByLabel("Skill").inputValue()) === "voice");
await page.getByLabel("What to work on").fill("letting my voice rise and fall");
await page.screenshot({ path: `${shots}/practice-one-thing.png` });
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();
check("the One Thing finishes the lesson", (await count(page, "notes")) === 1);
await page.getByRole("button", { name: "Back to lessons" }).click();
check("lesson 2 is done", await shows(page, 2, "done"));
check("lesson 3 opens tomorrow", await shows(page, 3, "opens_tomorrow"));
check("the streak is 2", await streakIs(page, 2));

// Lesson 3: three reads of the passage, each timed to a gear.
page = await open(2);
await openLesson(page, 3);
await page.getByRole("button", { name: "Start the lesson" }).click();
await guess(page, 5);
await page.getByRole("button", { name: "Done looking" }).click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
check(
  "the passage is on the teleprompter",
  await page
    .locator("[data-stretch] [data-script]")
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false),
);
await page.getByRole("button", { name: "Larger text" }).click();
check(
  "the teleprompter text gets larger",
  (await page.locator("[data-script-size]").getAttribute("data-script-size")) === "2" &&
    (await page.locator("[data-stretch] [data-script]").getAttribute("class")).includes("text-2xl"),
);
await page.getByRole("button", { name: "Start recording" }).click();
check("self-view is off while reading", await page.locator("[data-self-view-off]").isVisible());
for (const _ of [1, 2]) {
  await page.waitForTimeout(1_200);
  await page.getByRole("button", { name: /Next card/ }).click();
}
await page.waitForTimeout(1_200);
await page.getByRole("button", { name: "Finish" }).click();
await page.locator("[data-pace]").waitFor({ timeout: 20_000 });
const reads = await page.locator("[data-read]").count();
check("each of the 3 reads gets a pace", reads === 3);
await page.screenshot({ path: `${shots}/practice-pace.png` });
await guess(page, 6);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.getByRole("button", { name: /Write your One Thing/ }).click();
await page.getByLabel("What to work on").fill("slowing down when I'm unsure");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();

// Lesson 10: seven selfies, a warm-up, seven more, side by side. Lessons
// 4 to 9 are marked done; the body baseline reuses the voice one.
await markDone(page, [4, 5, 6, 7, 8, 9]);
await store(
  page,
  (db) =>
    new Promise((resolve) => {
      const tx = db.transaction(["videos", "video_files"], "readwrite");
      const all = tx.objectStore("videos").getAll();
      all.onsuccess = () => {
        const base = all.result.find((v) => v.lesson === 1 && v.status === "complete");
        const get = tx.objectStore("video_files").get(base.id);
        get.onsuccess = () => {
          const copy = { ...base, lesson: 7, track: "body", sealed: true };
          delete copy.id;
          const add = tx.objectStore("videos").add(copy);
          add.onsuccess = () => tx.objectStore("video_files").put(get.result, add.result);
        };
      };
      tx.oncomplete = resolve;
    }),
);
page = await open(3);
check("lesson 10 opens after 9", await shows(page, 10, "opens_now"));
await openLesson(page, 10);
await page.getByRole("button", { name: "Start the lesson" }).click();
await guess(page, 3);
await page.getByRole("button", { name: "Done looking" }).click();
await page.locator('[data-photos="cold"]').waitFor();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
for (let i = 0; i < 7; i++)
  await page.getByRole("button", { name: "Take the selfie" }).click({ timeout: 10_000 });
await page.getByRole("button", { name: "Take them again" }).click();
for (let i = 0; i < 7; i++)
  await page.getByRole("button", { name: "Take the selfie" }).click({ timeout: 10_000 });
await page.locator("[data-photo-grid] img").nth(13).waitFor({ timeout: 10_000 });
check(
  "the grid shows 7 before and 7 after",
  (await page.locator("[data-photo-grid] img").count()) === 14,
);
await page.screenshot({ path: `${shots}/practice-photo-grid.png` });
check(
  "the photo coach says which model it needs and how big it is",
  (await page.locator('[data-photo-coach="idle"]').innerText()).includes(
    "downloads the Face model (3.8 MB)",
  ),
);
await page.getByRole("button", { name: "Measure the photos" }).click();
await page.locator('[data-photo-coach="done"]').waitFor({ timeout: 120_000 });
check(
  "it measures each card before and after, with an average",
  (await page.locator('[data-photo-coach="done"] tbody tr').count()) === 8 &&
    (await page.locator("[data-photo-average]").count()) === 1,
);
await guess(page, 6);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.getByRole("button", { name: /Write your One Thing/ }).click();
await page.getByLabel("What to work on").fill("letting my eyebrows move");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();

// Lesson 12: practice, then a week of check-ins before the One Thing.
await markDone(page, [11]);
page = await open(4);
await openLesson(page, 12);
await page.getByRole("button", { name: "Start the lesson" }).click();
check(
  "the Face model downloaded for lesson 10 isn't asked for again",
  !(await page.locator('[data-coach="idle"]').innerText()).includes("downloads"),
);
await page.getByRole("button", { name: "Measure with the coach" }).click();
await page.locator('[data-coach="done"]').waitFor({ timeout: 120_000 });
check(
  "the coach measures eye contact and fills in the looked-away counter",
  (await page.locator('[data-measure="Eyes on the lens (%)"]').count()) === 1 &&
    (await page.locator('[data-count="Times you looked away"]').innerText()).trim() ===
      (await page.locator('[data-measure="Times you looked away"] dd').innerText()).trim(),
);
check(
  "and says when it found no face (the test camera has none)",
  (await page.locator('[data-coach="done"]').innerText()).includes("No face was found"),
);
await page.screenshot({ path: `${shots}/practice-coach.png`, fullPage: true });
await guess(page, 5);
await page.getByRole("button", { name: "Done looking" }).click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.locator("[data-framing-check]").waitFor({ timeout: 30_000 });
check(
  "with the Face model on the device, setup checks the framing (no face in the test camera)",
  (await page.locator("[data-framing-check]").getAttribute("data-framing-check")) === "no_one" &&
    (await page.locator("[data-framing-check]").innerText()).includes("Face the camera"),
);
await page.getByRole("button", { name: "Start recording" }).click();
await page.waitForTimeout(500);
check(
  "and stops checking while recording",
  (await page.locator("[data-framing-check]").count()) === 0,
);
await page.getByRole("button", { name: "Finish" }).click();
await guess(page, 6);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.getByRole("button", { name: /On to the mission/ }).click();
await page.getByRole("button", { name: "Start the mission" }).click();
check(
  "the mission says what to do with no one around",
  await page
    .locator("[data-alternatives]")
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false),
);
const checkIn = async (p, ease) => {
  await p.getByRole("button", { name: "Yes" }).click();
  await p.getByRole("radio", { name: String(ease), exact: true }).click();
  await p.getByLabel("One line on how it went").fill("Held it through a whole sentence");
  await p.getByRole("button", { name: "Check in" }).click();
  await p.locator("[data-checked-in], [data-can-finish]").first().waitFor();
};
await checkIn(page, 3);
check(
  "day 1 of 7 is checked in",
  (await page.locator("[data-mission-heading]").innerText()).includes("Day 1 of 7"),
);
await page.screenshot({ path: `${shots}/practice-mission.png` });
for (const day of [5, 6, 7]) {
  page = await open(day);
  if (day === 5) {
    check(
      "Today shows the mission's check-in",
      (await page.locator('[data-mission-card="12"]').innerText()).includes("Check in"),
    );
    await page.screenshot({ path: `${shots}/practice-today-mission.png` });
  }
  await openLesson(page, 12);
  check(`lesson 12 resumes at its mission on day ${day - 3}`, await stepIs(page, "mission"));
  await checkIn(page, 4);
}
page = await open(10);
await openLesson(page, 12);
await page.locator("[data-mission-heading]").waitFor();
check(
  "the mission can't finish before its week is over",
  (await page.locator("[data-can-finish]").count()) === 0,
);
page = await open(11);
await openLesson(page, 12);
check(
  "4 of 7 days after the week lets the lesson finish",
  await page
    .locator("[data-can-finish]")
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false),
);
await page.getByRole("button", { name: "Write your One Thing" }).click();
await page.getByLabel("What to work on").fill("looking back up after I think");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();

// Lesson 13: read your notes, then the ladder starts on its first step.
page = await open(12);
await openLesson(page, 13);
await page.getByRole("button", { name: "Start the lesson" }).click();
check("lesson 13 starts by reading your notes", await stepIs(page, "notes"));
check("all 4 notes are there", (await page.locator("[data-notes-review] li").count()) === 4);
await page.getByRole("button", { name: "I've read them" }).click();
await page.getByRole("button", { name: "Start the mission" }).click();
check(
  "the ladder starts on its first step",
  (await page.locator("[data-mission-heading]").innerText()).includes("Step 1 of 3: Greet"),
);
await checkIn(page, 5);
await page.screenshot({ path: `${shots}/practice-ladder.png` });

// Sparks: one from Today's button, with a feeling.
await page
  .getByRole("button", { name: "Back to lessons" })
  .click()
  .catch(() => undefined);
page = await open(12);
check(
  "finished tracks fold and the one in progress stays open",
  (await page.locator('[data-track="voice"]').evaluate((d) => !d.open)) &&
    (await page.locator('[data-track="body"]').evaluate((d) => !d.open)) &&
    (await page.locator('[data-track="bridge"]').evaluate((d) => d.open)),
);
await page.screenshot({ path: `${shots}/practice-today-folded.png` });
await page.locator("[data-today] [data-add-spark]").click();
await page.locator("[data-spark-form]").waitFor();
await page.getByLabel("What happened?").fill("A stranger laughed at my joke in the queue");
await page.getByRole("button", { name: "Proud" }).click();
await page.getByRole("button", { name: "Keep this spark" }).click();
await page.locator('[data-sparks="1"]').waitFor();
check("the spark is kept", (await count(page, "sparks")) === 1);
await page.screenshot({ path: `${shots}/practice-sparks.png` });

// The library: every recording, and a baseline warns before it's deleted.
const before = await videos(page);
await tab(page, "library");
await page.locator("[data-library]").waitFor();
check(
  "the library lists every recording",
  (await page.locator("[data-video]").count()) === before.length,
);
await page.locator('[data-video][data-kind="baseline"]').first().getByLabel("Delete").click();
check(
  "deleting a baseline says what it breaks",
  (await page.locator('[data-confirm="delete"]').innerText()).includes("Lessons 2 to 6"),
);
await page.screenshot({ path: `${shots}/practice-library.png` });
await page.getByRole("button", { name: "Keep it" }).click();

// Progress: the streak, the last five weeks and the notes.
await tab(page, "progress");
await page.locator("[data-totals]").waitFor();
check("progress lists the 4 notes", (await page.locator("[data-notes] li").count()) === 4);
check(
  "the calendar marks the days practised",
  (await page.locator('[data-day="active"]').count()) >= 6,
);
await page.screenshot({ path: `${shots}/practice-progress.png`, fullPage: true });

// A backup, everything deleted, and the backup restored.
await tab(page, "settings");
const [download] = await Promise.all([
  page.waitForEvent("download"),
  page.locator("[data-backup]").click(),
]);
const backupPath = `${shots}/${download.suggestedFilename()}`;
await download.saveAs(backupPath);
check(
  "the backup is a file with the recordings in it",
  download.suggestedFilename().endsWith(".zip") &&
    statSync(backupPath).size > before.reduce((n, v) => n + v.bytes, 0),
);
await page.screenshot({ path: `${shots}/practice-settings.png`, fullPage: true });
await page.getByRole("button", { name: "Delete everything…" }).click();
await page.getByRole("button", { name: "Delete everything", exact: true }).click();
await page.locator('[data-onboarding="goals"]').waitFor();
check("deleting everything starts again", (await videos(page)).length === 0);
await onboard(page);
await tab(page, "settings");
await page.locator("[data-restore-input]").setInputFiles(backupPath);
await page.locator('[data-confirm="restore"]').waitFor();
check(
  "the restore says what the backup holds",
  (await page.locator('[data-confirm="restore"]').innerText()).includes(
    `${before.length} recordings`,
  ),
);
await page.getByRole("button", { name: "Replace with the backup" }).click();
await page.locator("[data-data-message]").waitFor();
const after = await videos(page);
check(
  "the restore brings back every recording, byte for byte",
  after.length === before.length &&
    after.every((v) => before.some((b) => b.id === v.id && b.bytes === v.bytes)),
);
check(
  "and the notes and sparks",
  (await count(page, "notes")) === 4 && (await count(page, "sparks")) === 1,
);
await tab(page, "today");
check("and the lessons done", await shows(page, 12, "done"));

// Lesson 6 measures the silences from the sound and starts its count there.
await store(
  page,
  (db, today) =>
    new Promise((resolve) => {
      const tx = db.transaction("progress", "readwrite");
      tx.objectStore("progress").put({ lesson: 6, opened_on: today, done_on: null });
      tx.oncomplete = resolve;
    }),
);
page = await open(12);
await openLesson(page, 6);
await page.locator("[data-measured-silences]").waitFor({ timeout: 20_000 });
const measured = Number(
  await page.locator("[data-measured-silences]").getAttribute("data-measured-silences"),
);
check(
  "lesson 6 measures the silences and starts the counter there",
  (await page.locator('[data-count="Silences of a second or more"]').innerText()).trim() ===
    String(measured),
);
await page.screenshot({ path: `${shots}/practice-silences.png`, fullPage: true });

// Back after 13 days away: a welcome back, and the streak starts again.
page = await open(25);
check(
  "a long gap gets a welcome back",
  (await page.locator('[data-welcome-back="13"]').count()) === 1,
);
check("the streak starts again", await streakIs(page, 0));
await page.screenshot({ path: `${shots}/practice-welcome-back.png` });

// Seasons: the voice track starts again from a new baseline, and Compare
// can put Season 1's baseline and counts beside today's practice.
await page.locator('[data-track="voice"]').evaluate((d) => (d.open = true));
await page.locator('[data-new-season="voice"]').click();
await page.locator('[data-confirm="season"]').waitFor();
await page.screenshot({ path: `${shots}/practice-new-season.png` });
await page.getByRole("button", { name: "Start Season 2" }).click();
await page.locator('[data-track="voice"] [data-season="2"]').waitFor();
check(
  "a new season starts the voice track again from its baseline",
  (await shows(page, 1, "opens_now")) && (await shows(page, 2, "locked")),
);
check("and the body track keeps its progress", await shows(page, 7, "done"));
await page.locator('[data-lesson="1"]').click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator("[data-sealed]").waitFor({ timeout: 20_000 });
check(
  "the Season 2 baseline is saved and sealed, and Season 1's is kept",
  (await videos(page)).filter(
    (v) => v.lesson === 1 && v.kind === "baseline" && v.status === "complete",
  ).length === 2,
);
page = await open(26);
await openLesson(page, 2);
await page.getByRole("button", { name: "Start the lesson" }).click();
check("Season 2's lesson 2 starts again at Look Back", await stepIs(page, "look"));
await guess(page, 3);
await page.getByRole("button", { name: "Done looking" }).click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator('[data-card="0"]').waitFor();
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: /Next card/ }).click();
}
await page.getByRole("button", { name: "Finish" }).click();
await stepIs(page, "compare");
await page.locator("[data-season-switch]").waitFor();
check(
  "Compare offers this season's baseline and Season 1's",
  (await page.locator("[data-season-option]").count()) === 2,
);
await guess(page, 8);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.locator("[data-delta]").waitFor();
check(
  "against this season, the rating before is this season's",
  (await page.locator("[data-before-guess]").innerText()).trim() === "3",
);
await page.locator('[data-season-option="1"]').click();
check(
  "against Season 1, the baseline and the rating before are Season 1's",
  (await page.locator("[data-before-guess]").innerText()).trim() === "4" &&
    (await page.locator("[data-compare]").innerText()).includes("Season 1 baseline"),
);
await page.screenshot({ path: `${shots}/practice-compare-seasons.png`, fullPage: true });
await page.getByRole("button", { name: /Write your One Thing/ }).click();
await page.getByLabel("What to work on").fill("keeping the range I found");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();
await page.getByRole("button", { name: "Back to lessons" }).click();
await tab(page, "library");
await page.locator("[data-video-season]").first().waitFor();
check(
  "the library says which season each voice recording is from",
  (await page.locator("[data-video-season]").count()) > 0 &&
    (await page.locator('[data-video][data-kind="baseline"]').first().innerText()).includes(
      "Season",
    ),
);
await tab(page, "progress");
await page.locator('[data-seasons="voice"]').waitFor();
await page.locator('[data-watch-seasons="voice"]').click();
await page.locator('[data-seasons="voice"] video').nth(1).waitFor();
check(
  "progress shows both seasons' baselines side by side",
  (await page.locator('[data-seasons="voice"] [data-season-row]').count()) === 2 &&
    (await page.locator('[data-seasons="voice"] video').count()) === 2,
);
await page.screenshot({ path: `${shots}/practice-seasons.png`, fullPage: true });
await first.browser.close();

// A take cut short (the app goes to the background) gets one retake.
const fresh = await start();
page = fresh.page;
await onboard(page);
await page.getByRole("button", { name: "Start", exact: true }).click();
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

// Stories and Listening: a fresh learner with lessons 1 to 13 done.
const later = await start();
page = later.page;
await onboard(page);
await markDone(page, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
const openLater = async (day) => (await start({ dayOffset: day, context: later })).page;

// Lesson 14: a day of the spark week counts as soon as it has a spark.
page = await openLater(1);
check("the Stories track opens after lesson 13", await shows(page, 14, "opens_now"));
await openLesson(page, 14);
await page.getByRole("button", { name: "Start the lesson" }).click();
await page.getByRole("button", { name: "Start the mission" }).click();
await page.getByLabel("Today's spark").fill("The barista remembered my name");
await page.getByRole("button", { name: "Keep this spark" }).click();
await page.locator("[data-checked-in]").waitFor();
check("keeping a spark checks in the spark week", (await count(page, "sparks")) === 1);
page = await openLater(2);
await page.locator("[data-today] [data-add-spark]").click();
await page.getByLabel("What happened?").fill("A stranger held the lift for me");
await page.getByRole("button", { name: "Keep this spark" }).click();
await page.locator('[data-sparks="2"]').waitFor();
await tab(page, "today");
await openLesson(page, 14);
check(
  "a spark from the Sparks tab counts for the week too",
  (await page.locator("[data-mission]").getAttribute("data-mission")) === "2",
);
await markDone(page, [14]);

// Lesson 15: three banks, the vulnerable story marked.
page = await openLater(3);
await openLesson(page, 15);
await page.getByRole("button", { name: "Start the lesson" }).click();
await page.locator("[data-story-bank]").waitFor();
for (const [bank, line] of [
  ["high stakes", "The pitch the night before the launch"],
  ["vulnerable", "Forgetting my lines at the school play"],
  ["funny", "The dog that ate the wedding cake"],
]) {
  await page.getByLabel(`Add a ${bank} story`).fill(line);
  await page.getByLabel(`Add a ${bank} story`).press("Enter");
}
const ready = page.getByRole("button", { name: "My banks are ready" });
check("the banks wait for the vulnerable story's mark", await ready.isDisabled());
await page.getByRole("radio", { name: "Healed enough to tell (a scar)" }).click();
await page.screenshot({ path: `${shots}/practice-story-bank.png`, fullPage: true });
await ready.click();
check("three stories are banked", (await count(page, "stories")) === 3);
await page.getByLabel("What to work on").fill("starting at the spark");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();

// Lesson 16: the story baseline runs longer than the others.
page = await openLater(4);
await openLesson(page, 16);
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator("[data-sealed]").waitFor({ timeout: 30_000 });
const storyBaseline = (await videos(page)).find((v) => v.lesson === 16);
check(
  "the story baseline is sealed and up to three minutes",
  storyBaseline?.sealed &&
    storyBaseline.status === "complete" &&
    storyBaseline.duration_ms * 30 > 90_000,
);

// Lesson 17: build the story, then read it from the teleprompter.
page = await openLater(5);
await openLesson(page, 17);
await page.getByRole("button", { name: "Start the lesson" }).click();
await guess(page, 4);
await page.getByRole("button", { name: "Done looking" }).click();
await page.locator("[data-story-build]").waitFor();
await page.locator('[data-field="spark"]').fill("The curtain went up and my mind went blank.");
await page.locator('[data-field="when"]').fill("when I was nine");
await page.locator('[data-field="where"]').fill("at the school hall");
await page.locator('[data-field="point"]').fill("Now I know the room is rooting for you.");
await page.getByRole("button", { name: "Put the parts together" }).click();
check(
  "the parts make a first script",
  (await page.locator('[data-field="script"]').inputValue()).includes("my mind went blank"),
);
await page.screenshot({ path: `${shots}/practice-story-build.png`, fullPage: true });
await page.getByRole("button", { name: "Save and record it" }).click();
await page.locator("[data-stretch] [data-script]").waitFor();
check(
  "the teleprompter shows your story",
  (await page.locator("[data-script]").innerText()).includes("rooting for you"),
);
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: "Finish" }).click();
await guess(page, 6);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.getByRole("button", { name: /Write your One Thing/ }).click();
await page.getByLabel("What to work on").fill("ending on the point");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();

// Lesson 18: what it's about, and two bridges into it.
page = await openLater(6);
await openLesson(page, 18);
await page.getByRole("button", { name: "Start the lesson" }).click();
await page.locator("[data-story-link]").waitFor();
for (const w of ["nerves", "courage", "childhood", "performing", "support"]) {
  await page.getByLabel("Add a word").fill(w);
  await page.getByLabel("Add a word").press("Enter");
}
for (const [i, audience] of ["A job interview", "Dinner with friends"].entries()) {
  await page.getByLabel(`Situation ${i + 1}`).fill(audience);
  await page
    .locator(`[data-bridge="${i}"]`)
    .getByRole("button", { name: "Start it for me" })
    .click();
}
check(
  "a bridge sentence starts from a keyword and the story",
  (await page.getByLabel("Bridge sentence 1").inputValue()).startsWith(
    "When people talk about nerves",
  ),
);
await page.getByRole("button", { name: "Save the links" }).click();
await page.getByLabel("What to work on").fill("using one bridge this week");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();

// Lesson 19: optional and private; skipping it finishes it.
page = await openLater(7);
await openLesson(page, 19);
check(
  "the reframing lesson shows where to find support",
  await page.locator("[data-support]").isVisible(),
);
await page.screenshot({ path: `${shots}/practice-reframe-brief.png`, fullPage: true });
await page.locator("[data-skip]").click();
await page.locator("[data-lesson-done]").waitFor();
check("skipping it finishes the lesson and keeps nothing", (await count(page, "reframes")) === 0);
await page.locator('[data-milestone="stories"]').waitFor();
check(
  "finishing the Stories track shows its reel: the baseline, then the latest practice",
  (await page.locator('[data-milestone="stories"] video').count()) === 1 &&
    (await page.locator("[data-reel-clip]").innerText()).startsWith("Before"),
);
await page.screenshot({ path: `${shots}/practice-milestone.png`, fullPage: true });

// Lesson 20: who you practised with is kept with the check-in.
page = await openLater(8);
check("the Listening track opens after the Stories track", await shows(page, 20, "opens_now"));
await openLesson(page, 20);
await page.getByRole("button", { name: "Start the lesson" }).click();
await page.getByRole("button", { name: "Start the mission" }).click();
await page.getByRole("button", { name: "Yes" }).click();
await page.getByRole("radio", { name: "4", exact: true }).click();
await page.locator("[data-check-in] select").selectOption("Someone I'd like to know better");
await page.getByRole("button", { name: "Check in" }).click();
await page.locator("[data-checked-in]").waitFor();
check(
  "the history says who it was with",
  (await page.locator("[data-history]").innerText()).includes("Someone I'd like to know better"),
);
await markDone(page, [20, 21]);

// Lesson 22: the trap picked most often is named.
page = await openLater(10);
await openLesson(page, 22);
await page.getByRole("button", { name: "Start the lesson" }).click();
await page.getByRole("button", { name: "Start the mission" }).click();
for (const day of [10, 11]) {
  if (day === 11) {
    page = await openLater(day);
    await openLesson(page, 22);
  }
  await page.getByRole("button", { name: "Yes" }).click();
  await page.getByRole("radio", { name: "3", exact: true }).click();
  const checkInButton = page.getByRole("button", { name: "Check in" });
  if (day === 10)
    check("a check-in waits for a trap to be picked", await checkInButton.isDisabled());
  await page.getByRole("radio", { name: "Jumping in with advice" }).click();
  await checkInButton.click();
  await page.locator("[data-checked-in]").waitFor();
}
check(
  "your #1 trap is named",
  (await page.locator("[data-mission]").innerText()).includes(
    "Your #1 trap: Jumping in with advice",
  ),
);
await page.screenshot({ path: `${shots}/practice-listening-trap.png`, fullPage: true });
await later.browser.close();

// Lesson 6's transcript: the fake microphone says "um" and "uh"; the
// transcript marks them and starts the counter.
if (umsWav) {
  const umsRun = await start({
    microphone: umsWav,
    query: "?models=/models/&coachModels=/models/coach/",
  });
  page = umsRun.page;
  await onboard(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  await page.getByRole("button", { name: "Start recording" }).click();
  await page.locator("[data-sealed]").waitFor({ timeout: 30_000 });
  await markDone(page, [2, 3, 4, 5]);
  page = (
    await start({
      dayOffset: 1,
      context: umsRun,
      query: "?models=/models/&coachModels=/models/coach/",
    })
  ).page;
  await openLesson(page, 6);
  await page.getByRole("button", { name: "Start the lesson" }).click();
  await page.getByRole("button", { name: "Make a transcript" }).click();
  await page.locator('[data-transcript="done"]').waitFor({ timeout: 180_000 });
  const heard = Number(await page.locator("[data-non-words]").getAttribute("data-non-words"));
  check(
    "the transcript keeps and marks the ums",
    heard >= 1 && (await page.locator('[data-hit="non_word"]').count()) === heard,
  );
  check(
    "and starts the non-words counter there",
    (await page.locator('[data-count="Non-words (um, uh)"]').innerText()).trim() === String(heard),
  );
  await page.screenshot({ path: `${shots}/practice-transcript.png`, fullPage: true });
  await umsRun.browser.close();
}

// Practising in French: lesson 3's gears wait until the slow and fast
// reads set your own scale. And Body first opens lesson 7 before lesson 1.
const elsewhere = await start();
page = elsewhere.page;
await onboard(page);
await tab(page, "settings");
await page.locator("[data-practice-language]").selectOption("fr");
await page.getByRole("radio", { name: "Body first" }).click();
await tab(page, "today");
check(
  "Body first opens lesson 7 before lesson 1",
  (await shows(page, 7, "opens_now")) && (await shows(page, 1, "locked")),
);
await tab(page, "settings");
await page.getByRole("radio", { name: "Voice first" }).click();
await tab(page, "today");
await page.getByRole("button", { name: "Start", exact: true }).click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator("[data-sealed]").waitFor({ timeout: 20_000 });
await markDone(page, [2]);
const readThree = async (p) => {
  await p.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  await p.getByRole("button", { name: "Start recording" }).click();
  for (const ms of [1_200, 2_400]) {
    await p.waitForTimeout(ms);
    await p.getByRole("button", { name: /Next card/ }).click();
  }
  await p.waitForTimeout(1_000);
  await p.getByRole("button", { name: "Finish" }).click();
  await p.locator("[data-pace-note]").waitFor({ timeout: 20_000 });
};
page = (await start({ dayOffset: 1, context: elsewhere })).page;
await openLesson(page, 3);
await page.getByRole("button", { name: "Start the lesson" }).click();
await guess(page, 5);
await page.getByRole("button", { name: "Done looking" }).click();
await readThree(page);
check(
  "in French, lesson 3 hides the English gears and sets your own scale",
  (await page.locator("[data-pace-note]").innerText()).includes("hidden for Français") &&
    (await page.locator("[data-gear]").count()) === 0,
);
await page.screenshot({ path: `${shots}/practice-pace-own-scale.png` });
await guess(page, 6);
await page.getByRole("button", { name: "Save the comparison" }).click();
await page.getByRole("button", { name: /Write your One Thing/ }).click();
await page.getByLabel("What to work on").fill("ralentir");
await page.getByRole("button", { name: "Save and finish the lesson" }).click();
await page.locator("[data-lesson-done]").waitFor();
await page.getByRole("button", { name: "Practise again" }).click();
await readThree(page);
check(
  "the next reads show gears on your own scale",
  (await page.locator("[data-pace-note]").innerText()).includes("your own scale") &&
    (await page.locator("[data-gear]").count()) === 3,
);
await elsewhere.browser.close();

// The camera refused but the microphone allowed: voice lessons record
// sound alone and skip the sound-off pass; body lessons wait for the camera.
const voiceOnly = await start();
await voiceOnly.context.addInitScript(() => {
  const media = navigator.mediaDevices;
  const real = media.getUserMedia.bind(media);
  media.getUserMedia = (constraints) =>
    constraints?.video
      ? Promise.reject(new DOMException("Permission denied", "NotAllowedError"))
      : real(constraints);
});
page = await voiceOnly.context.newPage();
await page.addInitScript(() => localStorage.setItem("marshmemos.practice.testClock", "fast"));
await page.goto(`${base}?coachModels=/models/coach/`);
await page.getByRole("tab", { name: "Practice" }).click();
await onboard(page);
await page.getByRole("button", { name: "Start", exact: true }).click();
await page.locator("[data-audio-only]").waitFor({ timeout: 10_000 });
check(
  "with the camera refused, the voice baseline records sound alone",
  (await page.getByRole("button", { name: "Start recording" }).isEnabled()) &&
    (await page.locator("[data-framing]").count()) === 0,
);
await page.screenshot({ path: `${shots}/practice-voice-only.png` });
await page.getByRole("button", { name: "Start recording" }).click();
await page.locator("[data-sealed]").waitFor({ timeout: 20_000 });
const soundOnly = (await videos(page))[0];
check(
  "and keeps it as a sound recording",
  soundOnly?.audio_only === true && soundOnly.mime.startsWith("audio/") && soundOnly.bytes > 1_000,
);
await markDone(page, [2, 3, 4, 5, 6]);
const voiceOnlyNext = await start({ dayOffset: 1, context: voiceOnly });
page = voiceOnlyNext.page;
await page.locator('[data-lesson="7"]').click();
await page.locator("[data-camera-problem]").waitFor({ timeout: 10_000 });
check(
  "a body lesson waits for the camera",
  await page.getByRole("button", { name: "Start recording" }).isDisabled(),
);
await page.getByRole("button", { name: "Seated" }).click();
check(
  "body lessons can be done seated, with their own outline and setup",
  (await page.locator('[data-seating="seated"]').count()) === 1 &&
    (await page.getByText(/Sit on a firm chair/).count()) === 1,
);
// The choice is saved before the app goes away.
await page.waitForFunction(
  () =>
    new Promise((resolve) => {
      const open = indexedDB.open("marshmemos-practice");
      open.onsuccess = () => {
        const get = open.result.transaction("settings").objectStore("settings").get("settings");
        get.onsuccess = () => resolve(get.result?.seated === true);
        get.onerror = () => resolve(false);
      };
      open.onerror = () => resolve(false);
    }),
);
await page.reload();
await page.getByRole("tab", { name: "Practice" }).click();
await page.locator('[data-lesson="7"]').click();
check(
  "and seated is remembered",
  await page
    .locator('[data-seating="seated"]')
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false),
);
await voiceOnly.browser.close();

// A blocked camera says where to allow it, and Try again picks it up.
const blocked = await start();
page = blocked.page;
await onboard(page);
await page.evaluate(() => {
  const media = navigator.mediaDevices;
  window.realGetUserMedia = media.getUserMedia.bind(media);
  media.getUserMedia = () =>
    Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
});
await page.getByRole("button", { name: "Start", exact: true }).click();
await page.locator('[data-camera-problem="blocked"]').waitFor();
check(
  "a blocked camera says where to allow it",
  (await page.locator("[data-camera-problem]").innerText()).includes(
    "Allow the camera and microphone",
  ),
);
check(
  "and recording waits for it",
  await page.getByRole("button", { name: "Start recording" }).isDisabled(),
);
await page.screenshot({ path: `${shots}/practice-camera-blocked.png` });
await page.evaluate(() => {
  navigator.mediaDevices.getUserMedia = window.realGetUserMedia;
});
await page.getByRole("button", { name: "Try again" }).click();
await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
check(
  "once allowed, Try again starts the camera",
  (await page.locator("[data-camera-problem]").count()) === 0 &&
    (await page.getByRole("button", { name: "Start recording" }).isEnabled()),
);
await blocked.browser.close();

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}`);
  if (!ok) failed++;
}
process.exit(failed ? 1 : 0);
