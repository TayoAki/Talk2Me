// The Practice rules from marshmemos-core through WebAssembly, for the
// iPhone app and the browser.
import * as wasm from "../wasm/marshmemos_wasm.js";
import { core } from "../lib/core";
import type { PracticeRules } from "./rules";

export const wasmRules = async (): Promise<PracticeRules> => {
  await core();
  return {
    lessonStates: async (count, progress, today) =>
      JSON.parse(wasm.practiceLessonStates(count, JSON.stringify(progress), today)),
    streak: async (activeDays, today) =>
      JSON.parse(wasm.practiceStreak(JSON.stringify(activeDays), today)),
    activityDay: async (localMs) => wasm.practiceActivityDay(localMs),
  };
};
