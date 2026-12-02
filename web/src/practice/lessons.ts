// The course, in book order. Steps are in our own words; scripts written by
// the book's author are pasted in by the user and stay on their devices.
import type { Lesson, Track } from "./types";

export const TRACKS: { track: Track; title: string }[] = [
  { track: "voice", title: "Voice" },
  { track: "body", title: "Body" },
  { track: "bridge", title: "Into the real world" },
];

const BASELINE_PROMPT =
  "Talk for a minute and a half about something that happened to you this week. Don't plan it, and don't stop to fix anything.";

export const LESSONS: Lesson[] = [
  {
    number: 1,
    track: "voice",
    title: "Voice baseline",
    kind: "baseline",
    minutes: 5,
    framing: "head_and_shoulders",
    camera: "back",
    summary: '90 seconds of unscripted talk: your honest "before" for the voice lessons.',
    setup: [
      "Sit down with the camera at eye level, about an arm's length away.",
      "Frame your head and shoulders inside the outline.",
      "Talk for at least a minute; it stops by itself at a minute and a half.",
      "You won't watch it yet: it stays sealed until lesson 2.",
    ],
    prompt: BASELINE_PROMPT,
  },
  {
    number: 2,
    track: "voice",
    title: "Emotional tone",
    kind: "practice",
    minutes: 15,
    lens: "Emotion range",
    summary: "One sentence said seven ways, one emotion at a time.",
    setup: [],
  },
  {
    number: 3,
    track: "voice",
    title: "Speaking pace",
    kind: "practice",
    minutes: 20,
    lens: "Speaking rate",
    camera: "front",
    summary: "A passage read three ways: natural, slow and fast, timed to your gear.",
    setup: [],
  },
  {
    number: 4,
    track: "voice",
    title: "Pitch range",
    kind: "practice",
    minutes: 15,
    lens: "Melody and sentence endings",
    camera: "front",
    summary: "A children's story read with your pitch gliding from low to high.",
    setup: [],
  },
  {
    number: 5,
    track: "voice",
    title: "Volume control",
    kind: "practice",
    minutes: 10,
    lens: "Volume",
    summary: "One line climbing from level 1 to 10 and back down.",
    setup: [],
  },
  {
    number: 6,
    track: "voice",
    title: "Pauses and fillers",
    kind: "practice",
    minutes: 25,
    lens: "Silences, then non-words and filler words",
    camera: "front",
    summary: "A passage read with its pauses marked, then a count of your ums and likes.",
    setup: [],
  },
  {
    number: 7,
    track: "body",
    title: "Body baseline",
    kind: "baseline",
    minutes: 5,
    framing: "full_body",
    camera: "back",
    summary: '90 seconds standing, the whole of you in frame: your "before" for the body lessons.',
    setup: [
      "Stand up. Put the camera at chest height, two or three steps away.",
      "Fit your whole body, head to feet, inside the outline.",
      "Talk for at least a minute; it stops by itself at a minute and a half.",
      "It stays sealed until lesson 8.",
    ],
    prompt: BASELINE_PROMPT,
  },
  {
    number: 8,
    track: "body",
    title: "Posture",
    kind: "practice",
    minutes: 15,
    lens: "Shoulders, chest, head and weight",
    summary: "A quick grounding reset, then the same answer again.",
    setup: [],
  },
  {
    number: 9,
    track: "body",
    title: "Gestures",
    kind: "practice",
    minutes: 15,
    lens: "Where your hands are",
    summary: "Five lines, each with a different kind of gesture.",
    setup: [],
  },
  {
    number: 10,
    track: "body",
    title: "Facial expression",
    kind: "practice",
    minutes: 15,
    lens: "Resting face, brows and jaw",
    camera: "front",
    summary: "Seven emotion selfies before and after a face warm-up.",
    setup: [],
  },
  {
    number: 11,
    track: "body",
    title: "Purposeful movement",
    kind: "practice",
    minutes: 15,
    lens: "Moving on purpose",
    summary: "Three answers from three spots on the floor, quiet while you move.",
    setup: [],
  },
  {
    number: 12,
    track: "body",
    title: "Eye contact",
    kind: "mission",
    minutes: 15,
    lens: "Where your eyes go, and for how long",
    summary: "90 seconds holding the lens, then a week of eye contact with real people.",
    setup: [],
    missionDays: 7,
  },
  {
    number: 13,
    track: "bridge",
    title: "Real-world ladder",
    kind: "mission",
    minutes: 5,
    summary: "Greet, then compliment, then talk: each step opens once it feels easy.",
    setup: [],
  },
];

export const lessonOf = (n: number) => LESSONS.find((l) => l.number === n);

/** Baselines record and seal at least this long, and stop at the maximum. */
export const BASELINE_MIN_MS = 60_000;
export const BASELINE_MAX_MS = 90_000;
