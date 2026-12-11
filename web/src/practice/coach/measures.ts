// What the coach measures, from landmarks the vision models found in a
// recording's frames. Pure functions: no models, no browser, easy to test.
// Coordinates are the models' normalized image coordinates (0 to 1, y down).

export interface Point {
  x: number;
  y: number;
  /** How sure the model is the point is visible, 0 to 1. */
  v?: number;
}

/** One sampled frame of the face model. */
export interface FaceFrame {
  t: number;
  found: boolean;
  /** Eye direction from the blendshapes (largest of the two eyes), 0 to 1. */
  look?: { out: number; in: number; up: number; down: number };
  /** Head turn left/right and up/down, in degrees. */
  yaw?: number;
  pitch?: number;
}

/** One sampled frame of the body model: its 33 landmarks, or none. */
export interface PoseFrame {
  t: number;
  points: Point[] | null;
}

/** One sampled frame of the hand model. */
export interface HandFrame {
  t: number;
  hands: number;
}

const pct = (n: number, of: number) => (of === 0 ? 0 : Math.round((n / of) * 100));
const visible = (p: Point | undefined) => !!p && (p.v ?? 1) >= 0.5;
const angle = (a: Point, b: Point) => Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
/** A line's tilt from level, in degrees, whichever way it's drawn. */
const tilt = (a: Point, b: Point) => {
  const d = angle(a, b);
  return Math.min(d, Math.abs(180 - d));
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** The pose model's landmark numbers. */
export const POSE = {
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** Whether the eyes are on the lens: face found, head within 20° and the
 * eyes not turned away. */
export const lookingAtLens = (f: FaceFrame) =>
  f.found &&
  Math.abs(f.yaw ?? 0) <= 20 &&
  Math.abs(f.pitch ?? 0) <= 20 &&
  Math.max(f.look?.out ?? 0, f.look?.in ?? 0, f.look?.up ?? 0, f.look?.down ?? 0) < 0.5;

export interface EyeContact {
  /** Share of the time the eyes were on the lens. */
  lookingPct: number;
  /** Times the eyes left the lens for half a second or more. */
  breaks: number;
  /** The longest unbroken stretch on the lens, in seconds. */
  longestHoldS: number;
  /** Share of the time no face was found. */
  noFacePct: number;
}

export function eyeContact(frames: FaceFrame[], stepMs: number): EyeContact {
  const minAway = Math.max(1, Math.round(500 / stepMs));
  let breaks = 0;
  let away = 0;
  let hold = 0;
  let longest = 0;
  for (const f of frames) {
    if (lookingAtLens(f)) {
      if (away >= minAway) breaks++;
      away = 0;
      hold++;
      longest = Math.max(longest, hold);
    } else {
      away++;
      hold = 0;
    }
  }
  return {
    lookingPct: pct(frames.filter(lookingAtLens).length, frames.length),
    breaks,
    longestHoldS: Math.round((longest * stepMs) / 100) / 10,
    noFacePct: pct(frames.filter((f) => !f.found).length, frames.length),
  };
}

export interface Posture {
  /** Share of the time the shoulders were level (within 5°). */
  levelPct: number;
  /** How far the shoulders tilt on average, in degrees. */
  shoulderTiltDeg: number;
  /** How far the head tilts on average, in degrees. */
  headTiltDeg: number;
  /** How high the head sits over the shoulders, in shoulder widths: a
   * dropped or forward head makes it smaller. */
  headHeight: number;
  noBodyPct: number;
}

export function posture(frames: PoseFrame[]): Posture {
  const shoulders: number[] = [];
  const heads: number[] = [];
  const heights: number[] = [];
  let level = 0;
  let seen = 0;
  for (const f of frames) {
    const p = f.points;
    const ls = p?.[POSE.leftShoulder];
    const rs = p?.[POSE.rightShoulder];
    if (!p || !visible(ls) || !visible(rs)) continue;
    seen++;
    const t = tilt(ls!, rs!);
    shoulders.push(t);
    if (t <= 5) level++;
    const le = p[POSE.leftEar];
    const re = p[POSE.rightEar];
    if (visible(le) && visible(re)) heads.push(tilt(le, re));
    const width = Math.hypot(ls!.x - rs!.x, ls!.y - rs!.y);
    const nose = p[POSE.nose];
    if (visible(nose) && width > 0) heights.push(((ls!.y + rs!.y) / 2 - nose.y) / width);
  }
  return {
    levelPct: pct(level, seen),
    shoulderTiltDeg: Math.round(mean(shoulders) * 10) / 10,
    headTiltDeg: Math.round(mean(heads) * 10) / 10,
    headHeight: Math.round(mean(heights) * 100) / 100,
    noBodyPct: pct(frames.length - seen, frames.length),
  };
}

export interface Gestures {
  /** Share of the time at least one hand was in view. */
  handsVisiblePct: number;
  /** Share of the time a wrist was above the hips: hands up where they
   * can be seen working. */
  aboveWaistPct: number;
  /** Share of the time the hands were moving. */
  movingPct: number;
}

export function gestures(hands: HandFrame[], pose: PoseFrame[]): Gestures {
  let above = 0;
  let moving = 0;
  let measured = 0;
  let prev: Point[] | null = null;
  for (const f of pose) {
    const p = f.points;
    if (!p || !visible(p[POSE.leftShoulder]) || !visible(p[POSE.rightShoulder])) {
      prev = null;
      continue;
    }
    measured++;
    const hipY = Math.max(p[POSE.leftHip]?.y ?? 1, p[POSE.rightHip]?.y ?? 1);
    const wrists = [p[POSE.leftWrist], p[POSE.rightWrist]].filter(visible);
    if (wrists.some((w) => w.y < hipY)) above++;
    const width = Math.hypot(
      p[POSE.leftShoulder].x - p[POSE.rightShoulder].x,
      p[POSE.leftShoulder].y - p[POSE.rightShoulder].y,
    );
    if (prev && width > 0) {
      const moved = [POSE.leftWrist, POSE.rightWrist].some((i) => {
        const a = prev![i];
        const b = p[i];
        return visible(a) && visible(b) && Math.hypot(a.x - b.x, a.y - b.y) / width > 0.08;
      });
      if (moved) moving++;
    }
    prev = p;
  }
  return {
    handsVisiblePct: pct(hands.filter((h) => h.hands > 0).length, hands.length),
    aboveWaistPct: pct(above, measured),
    movingPct: pct(moving, Math.max(1, measured - 1)),
  };
}

export interface Movement {
  /** Times you moved to a new spot. */
  moves: number;
  /** Share of the time you stood still. */
  stillPct: number;
}

export function movement(frames: PoseFrame[], stepMs: number): Movement {
  // Where the hips are, in shoulder widths, a second apart.
  const window = Math.max(1, Math.round(1000 / stepMs));
  const centers: (number | null)[] = frames.map((f) => {
    const p = f.points;
    if (!p || !visible(p[POSE.leftHip]) || !visible(p[POSE.rightHip])) return null;
    const width = Math.abs(p[POSE.leftShoulder].x - p[POSE.rightShoulder].x) || 0.2;
    return (p[POSE.leftHip].x + p[POSE.rightHip].x) / 2 / width;
  });
  let moves = 0;
  let still = 0;
  let counted = 0;
  let wasMoving = false;
  for (let i = window; i < centers.length; i++) {
    const a = centers[i - window];
    const b = centers[i];
    if (a === null || b === null) continue;
    counted++;
    const isMoving = Math.abs(b - a) > 0.35;
    if (isMoving && !wasMoving) moves++;
    if (!isMoving) still++;
    wasMoving = isMoving;
  }
  return { moves, stillPct: pct(still, counted) };
}

/** How much a face moves from neutral in a photo: the strongest of the
 * expression blendshapes, 0 to 1. Blinks and eye direction don't count. */
export function expressiveness(blendshapes: { name: string; score: number }[]): number {
  return blendshapes
    .filter((b) => !/^eye(Blink|Look)|_neutral/.test(b.name))
    .reduce((m, b) => Math.max(m, b.score), 0);
}

/** What a live framing check tells the person while they set up. */
export type FramingHint =
  | "ok"
  | "no_one"
  | "step_back"
  | "feet"
  | "head"
  | "centre"
  | "closer"
  | "farther";

/** Full-body framing from one frame of the body model: feet and head in
 * view, and the hips near the middle. */
export function bodyFraming(points: Point[] | null): FramingHint {
  if (!points) return "no_one";
  const ankles = [points[POSE.leftAnkle], points[POSE.rightAnkle]];
  const feetIn = ankles.some((p) => visible(p) && p.y <= 0.97);
  const nose = points[POSE.nose];
  const headIn = visible(nose) && nose.y >= 0.03;
  if (!feetIn && !headIn) return "step_back";
  if (!feetIn) return "feet";
  if (!headIn) return "head";
  const l = points[POSE.leftHip];
  const r = points[POSE.rightHip];
  if (visible(l) && visible(r)) {
    const x = (l.x + r.x) / 2;
    if (x < 0.3 || x > 0.7) return "centre";
  }
  return "ok";
}

/** Seated framing from one frame of the body model: head and both
 * shoulders in view, the shoulders near the middle. The feet can be out. */
export function seatedFraming(points: Point[] | null): FramingHint {
  if (!points) return "no_one";
  const nose = points[POSE.nose];
  const l = points[POSE.leftShoulder];
  const r = points[POSE.rightShoulder];
  const headIn = visible(nose) && nose.y >= 0.03;
  const shouldersIn = visible(l) && visible(r) && Math.max(l.y, r.y) <= 0.9;
  if (!headIn && !shouldersIn) return "step_back";
  if (!headIn) return "head";
  if (!shouldersIn) return "step_back";
  const x = (l.x + r.x) / 2;
  if (x < 0.3 || x > 0.7) return "centre";
  return "ok";
}

/** The box around the face model's landmarks. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const boxOf = (points: Point[]): Box =>
  points.reduce(
    (b, p) => ({
      left: Math.min(b.left, p.x),
      top: Math.min(b.top, p.y),
      right: Math.max(b.right, p.x),
      bottom: Math.max(b.bottom, p.y),
    }),
    { left: 1, top: 1, right: 0, bottom: 0 },
  );

/** Head-and-shoulders framing from the face's box: the face whole, not too
 * small or large, high enough for the shoulders to show, near the middle. */
export function faceFraming(face: Box | null): FramingHint {
  if (!face) return "no_one";
  const height = face.bottom - face.top;
  if (face.top < 0.02 || height > 0.55) return "farther";
  if (height < 0.12) return "closer";
  const x = (face.left + face.right) / 2;
  if (x < 0.3 || x > 0.7 || face.bottom > 0.8) return "centre";
  return "ok";
}
