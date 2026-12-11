// The coach's measurements, on made-up landmarks and sound:
//   node --experimental-strip-types --test tests/coach.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  POSE,
  bodyFraming,
  boxOf,
  eyeContact,
  faceFraming,
  seatedFraming,
  expressiveness,
  gestures,
  movement,
  posture,
  type FaceFrame,
  type PoseFrame,
} from "../src/practice/coach/measures.ts";
import { pitchOf, voiceMeasures } from "../src/practice/coach/voice.ts";

const STEP = 250;
const face = (on: boolean, i: number): FaceFrame =>
  on
    ? {
        t: i * STEP,
        found: true,
        yaw: 2,
        pitch: 1,
        look: { out: 0.1, in: 0.1, up: 0.05, down: 0.1 },
      }
    : { t: i * STEP, found: true, yaw: 35, pitch: 0, look: { out: 0.7, in: 0, up: 0, down: 0 } };

test("eye contact counts time on the lens, breaks of half a second or more, and the longest hold", () => {
  // 3 s on, 1 s away, 2 s on, a 0.25 s glance, 1 s on.
  const pattern = [
    ...Array(12).fill(true),
    ...Array(4).fill(false),
    ...Array(8).fill(true),
    false,
    ...Array(4).fill(true),
  ];
  const m = eyeContact(pattern.map(face), STEP);
  assert.equal(m.breaks, 1, "the quick glance isn't a break");
  assert.equal(m.longestHoldS, 3);
  assert.equal(m.lookingPct, Math.round((24 / 29) * 100));
  assert.equal(m.noFacePct, 0);
  assert.equal(eyeContact([{ t: 0, found: false }], STEP).noFacePct, 100);
});

const body = (
  opts: { tilt?: number; hipX?: number; wristY?: number; wristX?: number } = {},
): PoseFrame => {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.9 }));
  const dy = Math.tan(((opts.tilt ?? 0) * Math.PI) / 180) * 0.2;
  points[POSE.leftShoulder] = { x: 0.6, y: 0.4 + dy, v: 0.9 };
  points[POSE.rightShoulder] = { x: 0.4, y: 0.4, v: 0.9 };
  points[POSE.nose] = { x: 0.5, y: 0.25, v: 0.9 };
  points[POSE.leftEar] = { x: 0.55, y: 0.24, v: 0.9 };
  points[POSE.rightEar] = { x: 0.45, y: 0.24, v: 0.9 };
  const hip = opts.hipX ?? 0.5;
  points[POSE.leftHip] = { x: hip + 0.08, y: 0.7, v: 0.9 };
  points[POSE.rightHip] = { x: hip - 0.08, y: 0.7, v: 0.9 };
  points[POSE.leftWrist] = { x: opts.wristX ?? 0.65, y: opts.wristY ?? 0.8, v: 0.9 };
  points[POSE.rightWrist] = { x: 0.35, y: opts.wristY ?? 0.8, v: 0.9 };
  return { t: 0, points };
};

test("posture reads level shoulders and their tilt", () => {
  const level = posture([body(), body({ tilt: 2 })]);
  assert.equal(level.levelPct, 100);
  const tilted = posture([body({ tilt: 12 }), body({ tilt: 12 })]);
  assert.equal(tilted.levelPct, 0);
  assert.ok(Math.abs(tilted.shoulderTiltDeg - 12) < 0.5, String(tilted.shoulderTiltDeg));
  assert.ok(level.headHeight > 0.5);
  assert.equal(posture([{ t: 0, points: null }]).noBodyPct, 100);
});

test("gestures count hands in view, above the hips and moving", () => {
  const pose = [
    body({ wristY: 0.8 }),
    body({ wristY: 0.5, wristX: 0.65 }),
    body({ wristY: 0.5, wristX: 0.8 }),
    body({ wristY: 0.5, wristX: 0.8 }),
  ];
  const hands = [
    { t: 0, hands: 0 },
    { t: 1, hands: 2 },
    { t: 2, hands: 2 },
    { t: 3, hands: 1 },
  ];
  const g = gestures(hands, pose);
  assert.equal(g.handsVisiblePct, 75);
  assert.equal(g.aboveWaistPct, 75);
  assert.equal(g.movingPct, 67, "one of three steps moved");
});

test("movement counts moves to a new spot and time standing still", () => {
  const xs = [...Array(8).fill(0.3), ...Array(8).fill(0.7), ...Array(8).fill(0.7)];
  const m = movement(
    xs.map((x) => body({ hipX: x })),
    STEP,
  );
  assert.equal(m.moves, 1);
  assert.ok(m.stillPct > 50 && m.stillPct < 100, String(m.stillPct));
});

test("expressiveness takes the strongest expression, not blinks", () => {
  assert.equal(
    expressiveness([
      { name: "_neutral", score: 0.9 },
      { name: "eyeBlinkLeft", score: 0.95 },
      { name: "mouthSmileLeft", score: 0.6 },
      { name: "browInnerUp", score: 0.3 },
    ]),
    0.6,
  );
});

const tone = (hz: number, seconds: number, amp = 0.3) =>
  Float32Array.from(
    { length: Math.round(16_000 * seconds) },
    (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / 16_000),
  );
const join = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const silence = (seconds: number) => new Float32Array(Math.round(16_000 * seconds));

test("pitch is found for a voiced frame and not for silence", () => {
  const hz = pitchOf(tone(200, 0.064));
  assert.ok(hz && Math.abs(hz - 200) < 5, String(hz));
  assert.equal(pitchOf(silence(0.064)), null);
});

test("the voice measures read pitch range, falling endings and loudness spread", () => {
  // A phrase that holds at 220 Hz then falls to 165 Hz, a pause, a quieter
  // phrase that rises from 165 to 220 Hz, then a pause.
  const samples = join(
    tone(220, 1.2),
    tone(165, 0.4),
    silence(0.6),
    tone(165, 1.2, 0.1),
    tone(220, 0.4, 0.1),
    silence(0.6),
  );
  const v = voiceMeasures(samples);
  assert.ok(v.pitchRangeSt >= 4 && v.pitchRangeSt <= 6, String(v.pitchRangeSt));
  assert.deepEqual(v.endings, { falling: 1, rising: 1, level: 0 });
  assert.ok(v.loudnessRangeDb >= 8, String(v.loudnessRangeDb));
});

test("full-body framing asks for the feet, the head or the middle", () => {
  const body = (over: Record<number, { x: number; y: number; v?: number }>) => {
    const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.9 }));
    points[POSE.nose] = { x: 0.5, y: 0.12, v: 0.9 };
    points[POSE.leftAnkle] = { x: 0.47, y: 0.9, v: 0.9 };
    points[POSE.rightAnkle] = { x: 0.53, y: 0.9, v: 0.9 };
    for (const [i, p] of Object.entries(over)) points[Number(i)] = { v: 0.9, ...p };
    return points;
  };
  assert.equal(bodyFraming(null), "no_one");
  assert.equal(bodyFraming(body({})), "ok");
  const offFeet = {
    [POSE.leftAnkle]: { x: 0.47, y: 1.1, v: 0.1 },
    [POSE.rightAnkle]: { x: 0.53, y: 1.1, v: 0.1 },
  };
  assert.equal(bodyFraming(body(offFeet)), "feet");
  assert.equal(bodyFraming(body({ [POSE.nose]: { x: 0.5, y: -0.05, v: 0.2 } })), "head");
  assert.equal(
    bodyFraming(body({ ...offFeet, [POSE.nose]: { x: 0.5, y: -0.05, v: 0.2 } })),
    "step_back",
  );
  assert.equal(
    bodyFraming(body({ [POSE.leftHip]: { x: 0.12, y: 0.5 }, [POSE.rightHip]: { x: 0.2, y: 0.5 } })),
    "centre",
  );
});

test("head-and-shoulders framing checks the face's size and place", () => {
  const box = (left: number, top: number, size: number) =>
    boxOf([
      { x: left, y: top },
      { x: left + size * 0.8, y: top + size },
    ]);
  assert.equal(faceFraming(null), "no_one");
  assert.equal(faceFraming(box(0.4, 0.2, 0.25)), "ok");
  assert.equal(faceFraming(box(0.45, 0.25, 0.08)), "closer");
  assert.equal(faceFraming(box(0.3, 0.1, 0.7)), "farther");
  assert.equal(faceFraming(box(0.4, 0.0, 0.25)), "farther");
  assert.equal(faceFraming(box(0.05, 0.2, 0.25)), "centre");
  assert.equal(faceFraming(box(0.4, 0.6, 0.25)), "centre");
});

test("seated framing needs the head and shoulders, not the feet", () => {
  const seated = (over: Record<number, { x: number; y: number; v?: number }>) => {
    const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 1.2, v: 0.1 }));
    points[POSE.nose] = { x: 0.5, y: 0.15, v: 0.9 };
    points[POSE.leftShoulder] = { x: 0.4, y: 0.35, v: 0.9 };
    points[POSE.rightShoulder] = { x: 0.6, y: 0.35, v: 0.9 };
    for (const [i, p] of Object.entries(over)) points[Number(i)] = { v: 0.9, ...p };
    return points;
  };
  assert.equal(seatedFraming(null), "no_one");
  assert.equal(seatedFraming(seated({})), "ok");
  assert.equal(seatedFraming(seated({ [POSE.nose]: { x: 0.5, y: -0.1, v: 0.2 } })), "head");
  assert.equal(
    seatedFraming(seated({ [POSE.leftShoulder]: { x: 0.4, y: 0.95, v: 0.9 } })),
    "step_back",
  );
  assert.equal(
    seatedFraming(
      seated({
        [POSE.leftShoulder]: { x: 0.05, y: 0.35 },
        [POSE.rightShoulder]: { x: 0.2, y: 0.35 },
      }),
    ),
    "centre",
  );
});
