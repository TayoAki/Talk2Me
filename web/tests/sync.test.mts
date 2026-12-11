// How two devices' Practice records merge:
//   node --experimental-strip-types --test tests/sync.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mergeMission,
  mergeProgress,
  mergeSettings,
  mergeVideoFlags,
  sameRecord,
} from "../src/practice/syncMerge.ts";

test("progress keeps the earlier dates, and done on either device counts", () => {
  assert.deepEqual(
    mergeProgress(
      { lesson: 2, opened_on: 10, done_on: null },
      { lesson: 2, opened_on: 9, done_on: 12 },
    ),
    { lesson: 2, opened_on: 9, done_on: 12 },
  );
  assert.deepEqual(mergeProgress(undefined, { lesson: 3, opened_on: 5, done_on: null }), {
    lesson: 3,
    opened_on: 5,
    done_on: null,
  });
  assert.deepEqual(
    mergeProgress({ lesson: 1, opened_on: 4, done_on: 4 }, { lesson: 1, opened_on: 6, done_on: 6 }),
    { lesson: 1, opened_on: 4, done_on: 4 },
  );
});

test("a mission keeps its first start, longest extension and every passed day", () => {
  const a = { lesson: 12, started_on: 100, extra_days: 0, skipped: false, passed_by_choice: [2] };
  const b = {
    lesson: 12,
    started_on: 101,
    extra_days: 3,
    skipped: false,
    passed_by_choice: [2, 4],
  };
  assert.deepEqual(mergeMission(a, b), {
    lesson: 12,
    started_on: 100,
    extra_days: 3,
    skipped: false,
    skip_reflection: undefined,
    passed_by_choice: [2, 4],
  });
});

test("settings: the newer win, the reminder stays the device's own, seasons join", () => {
  const local = {
    onboarded: true,
    goals: ["a"],
    reminder: "08:00",
    weekly_goal: 3,
    updated_at: 100,
    seasons: [
      { track: "voice" as const, started_at: 50, previous: { progress: [], missions: [] } },
    ],
  };
  const remote = {
    onboarded: false,
    goals: ["b"],
    reminder: "19:30",
    weekly_goal: 5,
    updated_at: 200,
    seasons: [
      { track: "body" as const, started_at: 150, previous: { progress: [], missions: [] } },
    ],
  };
  const merged = mergeSettings(local, remote);
  assert.equal(merged.weekly_goal, 5);
  assert.deepEqual(merged.goals, ["b"]);
  assert.equal(merged.reminder, "08:00");
  assert.equal(merged.onboarded, true);
  assert.deepEqual(
    merged.seasons?.map((s) => s.track),
    ["voice", "body"],
  );
  assert.equal(merged.updated_at, 200);
  assert.equal(mergeSettings(remote, local).weekly_goal, 5, "the newer wins either way round");
});

test("a recording stays sealed only while sealed on both devices", () => {
  assert.deepEqual(
    mergeVideoFlags({ sealed: true, opened_early: false }, { sealed: false, opened_early: false }),
    { sealed: false, opened_early: false },
  );
  assert.deepEqual(
    mergeVideoFlags({ sealed: true, opened_early: false }, { sealed: true, opened_early: true }),
    { sealed: true, opened_early: true },
  );
});

test("records compare without their local ids", () => {
  assert.ok(sameRecord({ id: 1, uid: "x", a: 1 }, { id: 7, uid: "x", a: 1 }));
  assert.ok(!sameRecord({ id: 1, uid: "x", a: 1 }, { id: 1, uid: "x", a: 2 }));
});
