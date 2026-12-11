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
    missionStatus: async (mission, checkIns, today) =>
      JSON.parse(
        wasm.practiceMissionStatus(JSON.stringify(mission), JSON.stringify(checkIns), today),
      ),
    pace: async (words, speech, table) =>
      JSON.parse(wasm.practicePace(words, JSON.stringify(speech), JSON.stringify(table))),
    fillers: async (words, fillerWords, nonWords) =>
      JSON.parse(
        wasm.practiceFillers(
          JSON.stringify(
            words.map((w) => ({
              ...w,
              start_ms: Math.max(0, Math.round(w.start_ms)),
              end_ms: Math.max(0, Math.round(w.end_ms)),
            })),
          ),
          JSON.stringify(nonWords ?? []),
          JSON.stringify(fillerWords),
        ),
      ),
  };
};
