// When the camera can't be used (blocked, in use elsewhere, missing), and
// when the device is low on space: said the same way on every recorder, with
// where to fix it on this device. Nothing is lost; the lesson waits at the
// same step.
import { useEffect, useState } from "react";
import { useHost, type Platform } from "./host";

/** Space left below this gets a warning before recording. */
const LOW_SPACE = 500e6;

export const cameraHelp = (platform: Platform) =>
  platform === "iphone"
    ? "Allow the camera and microphone in Settings > Marshmemos, then try again."
    : platform === "mac"
      ? "Allow the camera and microphone in System Settings > Privacy & Security, then try again."
      : platform === "desktop"
        ? "Allow the camera and microphone in your system's privacy settings, then try again."
        : "Allow the camera and microphone for this site, then try again.";

/** Reads a getUserMedia failure: "blocked" when permission was refused. */
export const cameraErrorOf = (e: unknown) => {
  const name = (e as Error).name;
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  if (name === "NotReadableError") return "busy";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  return (e as Error).message;
};

export function CameraProblem({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const host = useHost();
  const text =
    error === "blocked"
      ? `Marshmemos can't use the camera. ${cameraHelp(host.platform)}`
      : error === "busy"
        ? "Another app is using the camera. Close it, then try again."
        : error === "missing"
          ? "No camera was found. Connect one, or use your iPhone as the Mac's camera, then try again."
          : `The camera didn't start: ${error}`;
  return (
    <div
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black p-6 text-center text-sm text-white"
      data-camera-problem={error}
      role="alert"
    >
      <p className="max-w-sm">{text}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-md bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/** A note before recording when the device is nearly full. */
export function SpaceWarning() {
  const [free, setFree] = useState<number | null>(null);
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then(({ quota, usage }) => {
        if (quota !== undefined && usage !== undefined) setFree(quota - usage);
      })
      .catch(() => undefined);
  }, []);
  if (free === null || free >= LOW_SPACE) return null;
  return (
    <p className="rounded-lg bg-warning-wash p-3 text-sm" data-low-space role="status">
      This device is low on space ({Math.max(0, Math.round(free / 1e6))} MB left). A 90-second video
      takes about 20 to 60 MB. Free some space, or back up and delete old recordings in Practice
      settings, before you record.
    </p>
  );
}
