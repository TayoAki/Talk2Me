// A live framing check while the person sets up: if the coach's Face or
// Body model is already on the device, it looks at the preview twice a
// second and says what to change. It never blocks recording, and without
// the model it shows nothing.
import { useEffect, useState, type RefObject } from "react";
import { Check } from "lucide-react";
import { useHost } from "../host";
import type { Framing } from "../types";
import { bodyFraming, boxOf, faceFraming, seatedFraming, type FramingHint } from "./measures";
import { faceLandmarker, missingModels, poseLandmarker } from "./vision";

const EVERY_MS = 500;

const SAY: Record<Framing, Record<FramingHint, string>> = {
  full_body: {
    ok: "You're in frame",
    no_one: "Step into the frame",
    step_back: "Step back until all of you is in view",
    feet: "Step back until your feet are in view",
    head: "Step back until your head is in view",
    centre: "Move to the middle of the frame",
    closer: "Move a little closer",
    farther: "Move back a little",
  },
  seated: {
    ok: "You're in frame",
    no_one: "Sit where the camera can see you",
    step_back: "Move back until your shoulders are in view",
    feet: "Move back a little",
    head: "Move back until your head is in view",
    centre: "Move to the middle of the frame",
    closer: "Move a little closer",
    farther: "Move back a little",
  },
  head_and_shoulders: {
    ok: "You're in frame",
    no_one: "Face the camera",
    step_back: "Move back a little",
    feet: "Move back a little",
    head: "Move back a little",
    centre: "Line your head up with the outline",
    closer: "Move a little closer",
    farther: "Move back a little",
  },
};

type Check = (video: HTMLVideoElement, at: number) => FramingHint;

async function checker(
  store: Parameters<typeof missingModels>[0],
  framing: Framing,
): Promise<{ check: Check; close: () => void } | null> {
  const model = framing === "head_and_shoulders" ? "face" : "pose";
  if ((await missingModels(store, [model])).length) return null;
  if (model === "pose") {
    const pose = await poseLandmarker(store, "VIDEO");
    const rule = framing === "seated" ? seatedFraming : bodyFraming;
    return {
      check: (video, at) => {
        const lm = pose.detectForVideo(video, at).landmarks?.[0];
        return rule(lm ? lm.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) : null);
      },
      close: () => pose.close(),
    };
  }
  const face = await faceLandmarker(store, "VIDEO");
  return {
    check: (video, at) => {
      const lm = face.detectForVideo(video, at).faceLandmarks?.[0];
      return faceFraming(lm?.length ? boxOf(lm) : null);
    },
    close: () => face.close(),
  };
}

export function FramingCheck({
  framing,
  video,
  paused,
}: {
  framing: Framing;
  video: RefObject<HTMLVideoElement>;
  /** Stops checking, for example while recording. */
  paused?: boolean;
}) {
  const host = useHost();
  const [hint, setHint] = useState<FramingHint | null>(null);

  useEffect(() => {
    if (paused) {
      setHint(null);
      return;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let close: (() => void) | undefined;
    let last: FramingHint | null = null;
    let lastAt = 0;
    void (async () => {
      let made: Awaited<ReturnType<typeof checker>>;
      try {
        made = await checker(host.store, framing);
      } catch {
        return;
      }
      if (!made) return;
      if (stopped) {
        made.close();
        return;
      }
      close = made.close;
      const tick = () => {
        if (stopped) return;
        const v = video.current;
        if (v && v.readyState >= 2 && v.videoWidth > 0) {
          try {
            // The model needs its timestamps to keep rising.
            lastAt = Math.max(lastAt + 1, Math.round(performance.now()));
            const now = made!.check(v, lastAt);
            // A hint shows once two checks in a row agree, so it doesn't flicker.
            if (now === last) setHint(now);
            last = now;
          } catch {
            // A frame the model couldn't read: try the next one.
          }
        }
        timer = setTimeout(tick, EVERY_MS);
      };
      tick();
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      close?.();
    };
  }, [framing, paused, host.store, video]);

  if (!hint) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center px-3"
      aria-live="polite"
    >
      <span
        className="flex items-center gap-1.5 rounded bg-black/65 px-2.5 py-1 text-sm text-white"
        data-framing-check={hint}
      >
        {hint === "ok" && <Check size={14} />}
        {SAY[framing][hint]}
      </span>
    </div>
  );
}
