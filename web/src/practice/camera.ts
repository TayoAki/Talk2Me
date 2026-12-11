// The camera and its recordings, through the web view's own media APIs: the
// same code records on the Mac (the desktop app's web view) and the iPhone.

/** The recording format: MP4 where the web view makes it (Safari, so the
 * Mac and iPhone), else WebM. Sound only when there's no camera. */
export function pickMime(audioOnly = false): string {
  const options = audioOnly
    ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"]
    : [
        "video/mp4;codecs=avc1,mp4a.40.2",
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ];
  return (
    options.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ??
    ""
  );
}

export type Facing = "front" | "back";

const AUDIO = { echoCancellation: true, noiseSuppression: true };

/** Camera and microphone, from the camera the lesson asks for (a Mac has
 * one). With `audioOnly`, a camera that's refused, missing or busy falls
 * back to the microphone alone, for lessons that only need the voice. */
export async function openCamera(
  facing: Facing = "front",
  { audioOnly = false }: { audioOnly?: boolean } = {},
): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: facing === "back" ? "environment" : "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: AUDIO,
    });
  } catch (e) {
    if (!audioOnly) throw e;
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: AUDIO });
    } catch {
      throw e;
    }
  }
}

/** A stream from the microphone alone. */
export const isAudioOnly = (stream: MediaStream | null) =>
  !!stream && stream.getVideoTracks().length === 0;

export const closeCamera = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((t) => t.stop());

export interface Take {
  started: number;
  /** Stops and returns the recording. */
  stop(): Promise<{ blob: Blob; duration_ms: number; mime: string }>;
}

/** Starts recording `stream`. `onInterrupted` runs if the camera goes away
 * or the app is sent to the background mid-take. */
export function startTake(stream: MediaStream, onInterrupted: () => void): Take {
  const mime = pickMime(isAudioOnly(stream));
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
  const started = performance.now();
  const interrupted = () => onInterrupted();
  const onHidden = () => document.visibilityState === "hidden" && interrupted();
  stream.getTracks().forEach((t) => t.addEventListener("ended", interrupted));
  document.addEventListener("visibilitychange", onHidden);
  recorder.start(1_000);
  let stopping: Promise<{ blob: Blob; duration_ms: number; mime: string }> | null = null;
  return {
    started,
    stop: () =>
      (stopping ??= new Promise((resolve) => {
        stream.getTracks().forEach((t) => t.removeEventListener("ended", interrupted));
        document.removeEventListener("visibilitychange", onHidden);
        const duration_ms = Math.round(performance.now() - started);
        const type =
          recorder.mimeType || mime || (isAudioOnly(stream) ? "audio/webm" : "video/webm");
        recorder.onstop = () =>
          resolve({ blob: new Blob(chunks, { type }), duration_ms, mime: type });
        if (recorder.state === "inactive") recorder.onstop(new Event("stop"));
        else recorder.stop();
      })),
  };
}

/** Tests run the clock faster so a 90-second take lasts 3 seconds. */
export const clockSpeed = (): number => {
  try {
    return localStorage.getItem("marshmemos.practice.testClock") === "fast" ? 30 : 1;
  } catch {
    return 1;
  }
};
