// The Practice rules both apps provide from marshmemos-core: through
// WebAssembly on the iPhone and the web, natively on the Mac.
import type {
  CheckIn,
  FillerHit,
  TimedWord,
  Day,
  LessonState,
  MissionKind,
  MissionStatus,
  Pace,
  Progress,
  Streak,
} from "./types";

/** A mission as the rules see it. */
export interface MissionInput {
  kind: MissionKind;
  started_on: Day;
  extra_days: number;
  skipped: boolean;
  passed_by_choice: number[];
}

/** One row of a pace table: the gear, and the fastest words per minute in it. */
export interface Gear {
  gear: number;
  up_to_wpm: number;
}

export interface PracticeRules {
  lessonStates(count: number, progress: Progress[], today: Day): Promise<LessonState[]>;
  streak(activeDays: Day[], today: Day): Promise<Streak>;
  /** The day an action at `localMs` counts for (3 a.m. grace). */
  activityDay(localMs: number): Promise<Day>;
  missionStatus(mission: MissionInput, checkIns: CheckIn[], today: Day): Promise<MissionStatus>;
  /** Pace of a read of `words` words, given where speech was found. */
  pace(words: number, speech: [number, number][], table: Gear[]): Promise<Pace>;
  /** Lesson 6's two passes: non-words (um, uh), then `fillerWords`. */
  /** Non-words default to English's (um, uh) when not given. */
  fillers(words: TimedWord[], fillerWords: string[], nonWords?: string[]): Promise<FillerHit[]>;
}

const DAY_MS = 86_400_000;

/** `ms` shifted to local wall-clock time, as milliseconds since the epoch. */
export const localMs = (ms: number) => ms - new Date(ms).getTimezoneOffset() * 60_000;

/** The local calendar day of `ms`. */
export const localDay = (ms: number): Day => Math.floor(localMs(ms) / DAY_MS);
