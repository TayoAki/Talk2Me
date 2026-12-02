import React from "react";
import { type } from "@tauri-apps/plugin-os";
import { commands } from "@/bindings";
import { Practice, type PracticeHost } from "@practice/index";
import { indexedDbStore } from "@practice/store";

/** Practice in the Mac app: the iPhone app's screens, with the rules from
 * the app's native core and records kept in its web view. */
const desktopHost = async (): Promise<PracticeHost> => ({
  rules: {
    lessonStates: (count, progress, today) =>
      commands.practiceLessonStates(count, progress, today),
    streak: (activeDays, today) => commands.practiceStreak(activeDays, today),
    activityDay: (localMs) => commands.practiceActivityDay(Math.round(localMs)),
  },
  store: indexedDbStore(),
  platform: type() === "macos" ? "mac" : "desktop",
  now: () => Date.now(),
});

export const PracticeSettings: React.FC = () => (
  <div className="max-w-3xl w-full mx-auto">
    <Practice host={desktopHost} />
  </div>
);
