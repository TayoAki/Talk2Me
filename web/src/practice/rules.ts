// The Practice rules both apps provide from marshmemos-core: through
// WebAssembly on the iPhone and the web, natively on the Mac.
import type { Day, LessonState, Progress, Streak } from "./types";

export interface PracticeRules {
  lessonStates(count: number, progress: Progress[], today: Day): Promise<LessonState[]>;
  streak(activeDays: Day[], today: Day): Promise<Streak>;
  /** The day an action at `localMs` counts for (3 a.m. grace). */
  activityDay(localMs: number): Promise<Day>;
}

const DAY_MS = 86_400_000;

/** `ms` shifted to local wall-clock time, as milliseconds since the epoch. */
export const localMs = (ms: number) => ms - new Date(ms).getTimezoneOffset() * 60_000;

/** The local calendar day of `ms`. */
export const localDay = (ms: number): Day => Math.floor(localMs(ms) / DAY_MS);
