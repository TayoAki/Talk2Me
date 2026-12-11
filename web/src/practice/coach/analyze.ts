// Runs the coach over a recording: samples its frames four times a second,
// runs only the models the lesson needs, and turns what they find into a few
// plain measures. Everything happens on the device.
import { to16kMono } from "../audio";
import type { PracticeStore } from "../store";
import {
  expressiveness,
  eyeContact,
  gestures,
  movement,
  posture,
  type FaceFrame,
  type HandFrame,
  type PoseFrame,
} from "./measures";
import { voiceMeasures } from "./voice";
import { faceLandmarker, handLandmarker, poseLandmarker, type CoachModel } from "./vision";

/** What a lesson asks the coach to look at. */
export type CoachLens = "eyes" | "posture" | "gestures" | "movement" | "expression" | "voice";

export const LENS_MODELS: Record<CoachLens, CoachModel[]> = {
  eyes: ["face"],
  posture: ["pose"],
  gestures: ["pose", "hands"],
  movement: ["pose"],
  expression: ["face"],
  voice: [],
};

/** Measures by name, with their unit in the name, as shown and compared. */
export type Measures = Record<string, number>;

export interface CoachReport {
  measures: Measures;
  /** Notes on what the measures can't be trusted for this time. */
  notes: string[];
}

const STEP_MS = 250;

/** Matrix from the face model (column-major 4×4) to head yaw and pitch. */
function headAngles(m: number[]): { yaw: number; pitch: number } {
  const r = (row: number, col: number) => m[col * 4 + row];
  const deg = 180 / Math.PI;
  return {
    yaw: Math.asin(Math.max(-1, Math.min(1, -r(2, 0)))) * deg,
    pitch: Math.atan2(r(2, 1), r(2, 2)) * deg,
  };
}

/** Seeks a video element to each sample time in turn. */
async function* frames(blob: Blob, durationMs: number) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(blob);
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("The video couldn't be read"));
    });
    for (let t = 0; t < durationMs; t += STEP_MS) {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.addEventListener("seeked", done, { once: true });
        setTimeout(done, 1500);
        video.currentTime = t / 1000;
      });
      yield { video, t };
    }
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
  }
}

/**
 * Measures a recording through the given lenses. `onProgress` gets 0 to 1.
 * The models must already be downloaded.
 */
export async function analyze(
  store: PracticeStore,
  blob: Blob,
  durationMs: number,
  lenses: CoachLens[],
  onProgress?: (fraction: number) => void,
): Promise<CoachReport> {
  const needs = new Set(lenses.flatMap((l) => LENS_MODELS[l]));
  const face = needs.has("face") ? await faceLandmarker(store, "VIDEO") : null;
  const pose = needs.has("pose") ? await poseLandmarker(store, "VIDEO") : null;
  const hands = needs.has("hands") ? await handLandmarker(store, "VIDEO") : null;
  const faceFrames: FaceFrame[] = [];
  const expressions: number[] = [];
  const poseFrames: PoseFrame[] = [];
  const handFrames: HandFrame[] = [];
  try {
    if (face || pose || hands) {
      for await (const { video, t } of frames(blob, durationMs)) {
        const ts = t + 1;
        if (face) {
          const r = face.detectForVideo(video, ts);
          const shapes = r.faceBlendshapes?.[0]?.categories ?? [];
          const score = (name: string) => shapes.find((c) => c.categoryName === name)?.score ?? 0;
          const both = (side: string) => Math.max(score(`${side}Left`), score(`${side}Right`));
          const matrix = r.facialTransformationMatrixes?.[0]?.data;
          faceFrames.push({
            t,
            found: r.faceLandmarks.length > 0,
            look: {
              out: both("eyeLookOut"),
              in: both("eyeLookIn"),
              up: both("eyeLookUp"),
              down: both("eyeLookDown"),
            },
            ...(matrix ? headAngles(Array.from(matrix)) : {}),
          });
          if (shapes.length) {
            expressions.push(
              expressiveness(shapes.map((c) => ({ name: c.categoryName, score: c.score }))),
            );
          }
        }
        if (pose) {
          const r = pose.detectForVideo(video, ts);
          const lm = r.landmarks?.[0];
          poseFrames.push({
            t,
            points: lm ? lm.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) : null,
          });
        }
        if (hands) {
          const r = hands.detectForVideo(video, ts);
          handFrames.push({ t, hands: r.landmarks?.length ?? 0 });
        }
        onProgress?.(Math.min(0.95, t / durationMs));
      }
    }
  } finally {
    face?.close();
    pose?.close();
    hands?.close();
  }

  const measures: Measures = {};
  const notes: string[] = [];
  if (lenses.includes("eyes")) {
    const m = eyeContact(faceFrames, STEP_MS);
    measures["Eyes on the lens (%)"] = m.lookingPct;
    measures["Times you looked away"] = m.breaks;
    measures["Longest hold (s)"] = m.longestHoldS;
    if (m.noFacePct > 30)
      notes.push(`No face was found ${m.noFacePct}% of the time: check your framing.`);
  }
  if (lenses.includes("posture")) {
    const m = posture(poseFrames);
    measures["Shoulders level (%)"] = m.levelPct;
    measures["Shoulder tilt (°)"] = m.shoulderTiltDeg;
    measures["Head tilt (°)"] = m.headTiltDeg;
    if (m.noBodyPct > 30) notes.push(`Your shoulders weren't in view ${m.noBodyPct}% of the time.`);
  }
  if (lenses.includes("gestures")) {
    const m = gestures(handFrames, poseFrames);
    measures["Hands in view (%)"] = m.handsVisiblePct;
    measures["Hands above your waist (%)"] = m.aboveWaistPct;
    measures["Hands moving (%)"] = m.movingPct;
  }
  if (lenses.includes("movement")) {
    const m = movement(poseFrames, STEP_MS);
    measures["Moves to a new spot"] = m.moves;
    measures["Standing still (%)"] = m.stillPct;
  }
  if (lenses.includes("expression") && expressions.length) {
    const sorted = [...expressions].sort((a, b) => a - b);
    measures["Face moving from neutral (%)"] = Math.round(
      (expressions.reduce((s, x) => s + x, 0) / expressions.length) * 100,
    );
    measures["Biggest expression (%)"] = Math.round(
      sorted[Math.floor(0.95 * (sorted.length - 1))] * 100,
    );
  }
  if (lenses.includes("voice")) {
    const v = voiceMeasures(await to16kMono(blob));
    measures["Pitch range (semitones)"] = v.pitchRangeSt;
    measures["Endings that fall"] = v.endings.falling;
    measures["Endings that rise"] = v.endings.rising;
    measures["Loudness range (dB)"] = v.loudnessRangeDb;
    if (v.medianHz === 0) notes.push("No voice was found in this recording.");
  }
  onProgress?.(1);
  return { measures, notes };
}

/** How much more the warm selfies moved the face than the cold ones (%),
 * from the face model run on each photo. */
export async function photoExpressions(store: PracticeStore, photos: Blob[]): Promise<number[]> {
  const face = await faceLandmarker(store, "IMAGE");
  try {
    const scores: number[] = [];
    for (const photo of photos) {
      const bitmap = await createImageBitmap(photo);
      const r = face.detect(bitmap);
      bitmap.close();
      const shapes = r.faceBlendshapes?.[0]?.categories ?? [];
      scores.push(expressiveness(shapes.map((c) => ({ name: c.categoryName, score: c.score }))));
    }
    return scores;
  } finally {
    face.close();
  }
}
