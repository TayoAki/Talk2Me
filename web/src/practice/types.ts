// Practice: shapes shared by the screens, the store and the rules. The rule
// types mirror marshmemos-core's practice module (serde JSON).

/** A local calendar day, counted from 1970-01-01. */
export type Day = number;

export type Track = "voice" | "body" | "bridge";

/** How the camera frames the person for a lesson. */
export type Framing = "head_and_shoulders" | "full_body";

export type LessonKind =
  /** Records and seals the "before" video of a track. */
  | "baseline"
  /** Look back at the baseline, stretch, compare, then one note. */
  | "practice"
  /** Practice with real people, checked in over days. */
  | "mission";

export interface Lesson {
  number: number;
  track: Track;
  title: string;
  kind: LessonKind;
  minutes: number;
  /** What the lesson looks at in the baseline, for practice lessons. */
  lens?: string;
  framing?: Framing;
  /** The phone camera to use; a Mac has one. */
  camera?: "back" | "front";
  /** What gets recorded or done, in a line. */
  summary: string;
  /** The setup, a step at a time. */
  setup: string[];
  /** What to talk about while recording, for baselines. */
  prompt?: string;
  /** The real-world days a mission lasts. */
  missionDays?: number;
}

export interface Progress {
  lesson: number;
  opened_on: Day | null;
  done_on: Day | null;
}

export type LessonState =
  | { state: "done"; on: Day }
  | { state: "open"; since: Day }
  | { state: "opens_now" }
  | { state: "opens_tomorrow" }
  | { state: "locked"; after: number };

export interface Streak {
  current: number;
  longest: number;
  freezes: number;
  frozen_days: Day[];
  today_done: boolean;
}

export type VideoKind = "baseline" | "stretch";

/** A recording, kept on this device. */
export interface Video {
  id: number;
  lesson: number;
  track: Track;
  kind: VideoKind;
  created_at: number;
  duration_ms: number;
  /** Baselines stay sealed until their first Look Back. */
  sealed: boolean;
  /** Watched before its Look Back, after a warning. */
  opened_early: boolean;
  /** "partial" when the take ended before the minimum. */
  status: "complete" | "partial";
  /** A technical retake replaced an unfinished take. */
  retake: boolean;
  mime: string;
}

/** Something done, for the streak and the weekly picture. */
export interface PracticeEvent {
  id?: number;
  name: "lesson_started" | "clip_recorded" | "lesson_done" | "mission_checkin" | "spark";
  lesson?: number;
  at: number;
  /** The local day it counts for, with the 3 a.m. grace. */
  day: Day;
}
