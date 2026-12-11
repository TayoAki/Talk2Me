// Practice: shapes shared by the screens, the store and the rules. The rule
// types mirror marshmemos-core's practice module (serde JSON).

/** A local calendar day, counted from 1970-01-01. */
export type Day = number;

export type Track = "voice" | "body" | "bridge" | "stories" | "listening";

/** How the camera frames the person for a lesson. */
export type Framing = "head_and_shoulders" | "full_body" | "seated";

export type LessonKind =
  /** Records and seals the "before" video of a track. */
  | "baseline"
  /** Look back at the baseline, stretch, compare, then one note. */
  | "practice"
  /** Practice with real people, checked in over days. */
  | "mission";

/** How a recording is played back in Look Back and Compare. */
export type PlayMode = "normal" | "audio_only" | "muted";

/** Look Back: the baseline through one lens. */
export interface LookSpec {
  /** Ways to watch it, in the order the lesson suggests. */
  modes: PlayMode[];
  /** What to look for, as questions. */
  questions: string[];
  /** Things to tap a counter for while watching. */
  counters?: string[];
  /** The gut-guess rating, 1 to 10. */
  guess: string;
  /** Show the timed-transcript count for fillers (lesson 6). */
  fillers?: boolean;
  /** Measure the silences from the sound, for this counter. */
  measureSilences?: string;
  /** What the coach measures for this lens. */
  coach?: ("eyes" | "posture" | "gestures" | "movement" | "expression" | "voice")[];
  /** Counters the coach starts, from its measures: counter → measure. */
  coachCounters?: Record<string, string>;
}

/** One card shown while practising: what to do now. */
export interface Card {
  /** Short heading: "Happy", "Level 3", "Slow". */
  title: string;
  /** What to do, in a line. */
  say?: string;
}

/** Stretch: the guided, exaggerated practice. */
export type StretchSpec =
  | {
      kind: "cards";
      /** Steps before recording (a warm-up, a reset). */
      before?: string[];
      cards: Card[];
      /** Text on the teleprompter, the same for every card. */
      script?: string;
      /** For pace: the script's word count is used per card. */
      pace?: boolean;
      /** Hide the preview while recording (front camera, script on screen). */
      selfViewOff?: boolean;
    }
  | {
      kind: "photos";
      /** One selfie per card, before and after a warm-up. */
      cards: Card[];
      warmUp: string[];
    };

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
  /** The skill the One Thing note is about: "voice", "posture". */
  skill?: string;
  look?: LookSpec;
  stretch?: StretchSpec;
  mission?: MissionSpec;
  /** Read your One Thing notes before starting (lesson 13). */
  reviewNotes?: boolean;
  /** How long a baseline may run, when not the usual 60 to 90 seconds. */
  recordMs?: { min: number; max: number };
  /** The Stories track's writing steps. */
  story?: "bank" | "build" | "link" | "reframe";
  /** A lesson you may skip, with no streak pressure (the reframing journal). */
  optional?: boolean;
  /** For full-body lessons done sitting down: what changes. */
  seated?: { summary?: string; setup?: string[]; cards?: string[] };
}

export type StoryBank = "stakes" | "vulnerable" | "funny";

/** One story in your banks, as a one-liner. */
export interface StoryEntry {
  id?: number;
  bank: StoryBank;
  line: string;
  /** For vulnerable stories: still hurts (wound) or healed enough to tell (scar). */
  flag?: "wound" | "scar" | null;
  at: number;
}

/** A story built out for telling (lesson 17) and linked to situations (lesson 18). */
export interface StoryDraft {
  id?: number;
  lesson: number;
  entry_id: number | null;
  spark: string;
  who: string;
  where: string;
  when: string;
  what: string;
  point: string;
  script: string;
  keywords: string[];
  bridges: { audience: string; sentence: string }[];
  at: number;
}

/** The private reframing journal (lesson 19). Text only, never shared. */
export interface Reframe {
  id?: number;
  entry_id: number | null;
  answers: string[];
  at: number;
}

export type MissionKind =
  | { type: "daily"; days: number }
  | { type: "count"; slots: string[] }
  | { type: "ladder"; levels: string[] };

export interface MissionSpec {
  kind: MissionKind;
  /** A day counts when a spark was kept that day (lesson 14). */
  fromSparks?: boolean;
  brief: string[];
  /** Asked at each check-in. */
  question: string;
  /** Levels or slots described, for ladders and counts. */
  steps?: string[];
  /** A reference card shown during the mission. */
  reference?: { title: string; lines: string[] };
  /** For daily missions: who the practice was with, picked at check-in. */
  people?: string[];
  /** Listening traps to pick from at check-in; the most picked is shown. */
  traps?: string[];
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
  /** Stretch clips: when each card started, in ms from the start. */
  marks?: number[];
  /** Recorded from the microphone alone (the camera was off). */
  audio_only?: boolean;
}

/** A look at a recording through the lesson's lens: before (the baseline)
 * or after (the stretch). */
export interface Review {
  id?: number;
  lesson: number;
  phase: "before" | "after";
  video_id: number | null;
  counts: Record<string, number>;
  /** The gut guess, 1 to 10. */
  guess: number | null;
  /** Answers to the lens questions. */
  notes: string;
  /** What the coach measured, by name, if it was asked. */
  measures?: Record<string, number>;
  at: number;
}

/** The One Thing note that finishes a lesson. */
export interface FocusNote {
  id?: number;
  lesson: number;
  skill: string;
  text: string;
  at: number;
}

export interface MissionRecord {
  lesson: number;
  started_on: Day;
  extra_days: number;
  skipped: boolean;
  skip_reflection?: string;
  passed_by_choice: number[];
}

export interface CheckIn {
  id?: number;
  lesson: number;
  day: Day;
  did_it: boolean;
  slot?: string | null;
  level?: number | null;
  ease?: number | null;
  reflection: string;
  trap?: string | null;
  at: number;
}

export interface MissionStatus {
  day_number: number;
  done: number;
  total: number;
  enough: number;
  can_finish: boolean;
  can_extend: boolean;
  checked_in_today: boolean;
  level: number | null;
  can_pass_by_choice: boolean;
  slots_left: string[];
  top_trap: string | null;
}

/** Selfies for the facial-expression lesson: one per card, cold or warm. */
export interface Photo {
  id?: number;
  lesson: number;
  phase: "cold" | "warm";
  card: number;
  at: number;
}

/** A moment that moved you, kept for the story lessons. */
export interface Spark {
  id?: number;
  text: string;
  /** A short voice memo, if recorded. */
  has_audio: boolean;
  emotion: string | null;
  at: number;
}

export interface PracticeSettings {
  /** Finished onboarding. */
  onboarded: boolean;
  goals: string[];
  /** Daily reminder, "HH:MM" local, or null for none. */
  reminder: string | null;
  /** Active days a week to aim for: 3, 5 or 7. */
  weekly_goal: number;
  /** Each time a track started again with a new baseline. */
  seasons?: SeasonStart[];
  /** Full-body lessons done sitting down. */
  seated?: boolean;
  /** Teleprompter text size, 0 (small) to 3 (largest). */
  script_size?: number;
  /** The language you practise in ("en" when unset). */
  language?: string;
  /** The Body track opens before the Voice track. */
  body_first?: boolean;
  /** When these settings last changed, so a sync keeps the newer. */
  updated_at?: number;
  /** Lesson 3's gears on your own scale, for a language other than English. */
  pace_scale?: { slow: number; fast: number };
}

/** A track starting again: Season 2 and on. The season before keeps its
 * recordings, reviews and notes; its progress and missions are kept here. */
export interface SeasonStart {
  track: Track;
  /** When the new season started (ms). Season 1 starts at 0. */
  started_at: number;
  /** The season before, as it was when this one started. */
  previous: { progress: Progress[]; missions: MissionRecord[] };
}

/** One word of a transcript, with its time in the recording. */
export interface TimedWord {
  text: string;
  start_ms: number;
  end_ms: number;
}

/** A non-word (um) or filler word (like) found in a transcript. */
export interface FillerHit {
  kind: "non_word" | "filler";
  /** Index of the first word matched, and how many words it spans. */
  word: number;
  words: number;
  matched: string;
  start_ms: number;
  end_ms: number;
}

export interface Pace {
  speaking_ms: number;
  words_per_minute: number;
  gear: number | null;
}

/** Something done, for the streak and the weekly picture. */
export interface PracticeEvent {
  id?: number;
  name:
    | "lesson_started"
    | "clip_recorded"
    | "lesson_done"
    | "mission_checkin"
    | "spark"
    | "step_done";
  lesson?: number;
  at: number;
  /** The local day it counts for, with the 3 a.m. grace. */
  day: Day;
}
