// The coach's eyes: MediaPipe's face, body and hand models (Apache-2.0),
// run in the app's web view. The engine ships with the app; each model
// downloads once, on request, and stays on the device.
import type { FaceLandmarker, HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";
import type { PracticeStore } from "../store";

export type CoachModel = "face" | "pose" | "hands";

const BASE = "https://storage.googleapis.com/mediapipe-models";
/** Tests serve the models locally: ?coachModels=/models/coach/ */
const LOCAL =
  typeof location === "undefined" ? null : new URLSearchParams(location.search).get("coachModels");
const at = (path: string) => (LOCAL ? `${LOCAL}${path.split("/").pop()}` : `${BASE}/${path}`);

export const COACH_MODELS: Record<
  CoachModel,
  { title: string; what: string; url: string; bytes: number }
> = {
  face: {
    title: "Face",
    what: "Eye contact and expression",
    url: at("face_landmarker/face_landmarker/float16/1/face_landmarker.task"),
    bytes: 3_758_596,
  },
  pose: {
    title: "Body",
    what: "Posture, gestures and movement",
    url: at("pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"),
    bytes: 5_777_746,
  },
  hands: {
    title: "Hands",
    what: "Gestures",
    url: at("hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"),
    bytes: 7_819_105,
  },
};

const storeKey = (m: CoachModel) => `coach:${m}`;

export async function missingModels(store: PracticeStore, models: CoachModel[]) {
  const have = new Set(await store.modelIds());
  return models.filter((m) => !have.has(storeKey(m)));
}

/** Downloads a model and keeps it, reporting progress from 0 to 1. */
export async function downloadModel(
  store: PracticeStore,
  model: CoachModel,
  onProgress?: (fraction: number) => void,
) {
  const { url, bytes } = COACH_MODELS[model];
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`download failed (${response.status})`);
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress?.(Math.min(1, got / bytes));
  }
  await store.saveModel(storeKey(model), new Blob(parts as BlobPart[]));
}

export const removeModel = (store: PracticeStore, model: CoachModel) =>
  store.deleteModel(storeKey(model));

let fileset: Promise<unknown> | null = null;
const vision = async () => {
  const mp = await import("@mediapipe/tasks-vision");
  fileset ??= Promise.resolve({ wasmLoaderPath, wasmBinaryPath });
  return { mp, files: (await fileset) as { wasmLoaderPath: string; wasmBinaryPath: string } };
};

async function modelBuffer(store: PracticeStore, model: CoachModel) {
  const blob = await store.model(storeKey(model));
  if (!blob) throw new Error(`The ${COACH_MODELS[model].title} model isn't downloaded`);
  return new Uint8Array(await blob.arrayBuffer());
}

type Mode = "VIDEO" | "IMAGE";

/** Tries the GPU first and falls back to the CPU. */
async function withDelegate<T>(make: (delegate: "GPU" | "CPU") => Promise<T>): Promise<T> {
  try {
    return await make("GPU");
  } catch {
    return make("CPU");
  }
}

export async function faceLandmarker(store: PracticeStore, mode: Mode): Promise<FaceLandmarker> {
  const { mp, files } = await vision();
  const modelAssetBuffer = await modelBuffer(store, "face");
  return withDelegate((delegate) =>
    mp.FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer, delegate },
      runningMode: mode,
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    }),
  );
}

export async function poseLandmarker(store: PracticeStore, mode: Mode): Promise<PoseLandmarker> {
  const { mp, files } = await vision();
  const modelAssetBuffer = await modelBuffer(store, "pose");
  return withDelegate((delegate) =>
    mp.PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer, delegate },
      runningMode: mode,
      numPoses: 1,
    }),
  );
}

export async function handLandmarker(store: PracticeStore, mode: Mode): Promise<HandLandmarker> {
  const { mp, files } = await vision();
  const modelAssetBuffer = await modelBuffer(store, "hands");
  return withDelegate((delegate) =>
    mp.HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer, delegate },
      runningMode: mode,
      numHands: 2,
    }),
  );
}
