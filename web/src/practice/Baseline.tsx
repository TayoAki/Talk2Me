// A track's "before" video: framed, timed, recorded once and sealed until
// its first Look Back. A take that ends under a minute (the camera went
// away, the app went to the background) doesn't count, and gets one
// technical retake; the unfinished take is kept.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Circle, Lock, Square } from "lucide-react";
import { BASELINE_MAX_MS, BASELINE_MIN_MS } from "./lessons";
import { clockSpeed, closeCamera, openCamera, startTake, type Take } from "./camera";
import { FramingGuide } from "./FramingGuide";
import { useHost } from "./host";
import { localDay, localMs } from "./rules";
import type { Lesson, Progress } from "./types";
import { clock, ghost, primary } from "./ui";

type Phase =
  | { name: "setup" }
  | { name: "recording" }
  | { name: "short"; reached_ms: number }
  | { name: "saving" }
  | { name: "sealed"; partial: boolean };

const cameraHelp = (platform: string) =>
  platform === "iphone"
    ? "Allow the camera and microphone in Settings > Marshmemos, then come back."
    : platform === "mac"
      ? "Allow the camera and microphone in System Settings > Privacy & Security, then come back."
      : platform === "desktop"
        ? "Allow the camera and microphone in your system's privacy settings, then come back."
        : "Allow the camera and microphone for this site, then try again.";

export function Baseline({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const host = useHost();
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "setup" });
  const [elapsed, setElapsed] = useState(0);
  const [retakeUsed, setRetakeUsed] = useState(false);
  const take = useRef<Take | null>(null);
  const speed = clockSpeed();

  const connect = useCallback(async () => {
    setCameraError(null);
    try {
      const s = await openCamera(lesson.camera ?? "front");
      setStream(s);
      return s;
    } catch (e) {
      setCameraError((e as Error).name === "NotAllowedError" ? "blocked" : (e as Error).message);
      return null;
    }
  }, [lesson.camera]);

  useEffect(() => {
    void connect();
    // An unfinished take from before means the retake is already used.
    void host.store
      .videos(lesson.number)
      .then((v) => setRetakeUsed(v.some((x) => x.kind === "baseline" && x.status === "partial")));
  }, [connect, host.store, lesson.number]);

  useEffect(() => () => closeCamera(stream), [stream]);
  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream, phase.name]);

  const finish = useCallback(
    async (partial: boolean) => {
      const today = localDay(host.now());
      const before = (await host.store.progress()).find((p) => p.lesson === lesson.number);
      const progress: Progress = {
        lesson: lesson.number,
        opened_on: before?.opened_on ?? today,
        done_on: today,
      };
      await host.store.setProgress(progress);
      await host.store.logEvent({
        name: "lesson_done",
        lesson: lesson.number,
        at: host.now(),
        day: await host.rules.activityDay(localMs(host.now())),
      });
      setPhase({ name: "sealed", partial });
    },
    [host, lesson.number],
  );

  const stop = useCallback(async () => {
    const current = take.current;
    if (!current) return;
    take.current = null;
    setPhase({ name: "saving" });
    const { blob, duration_ms, mime } = await current.stop();
    const reached = duration_ms * speed;
    const finished = reached >= BASELINE_MIN_MS;
    await host.store.addVideo(
      {
        lesson: lesson.number,
        track: lesson.track,
        kind: "baseline",
        created_at: host.now(),
        duration_ms,
        sealed: true,
        opened_early: false,
        status: finished ? "complete" : "partial",
        retake: retakeUsed,
        mime,
      },
      blob,
    );
    await host.store.logEvent({
      name: "clip_recorded",
      lesson: lesson.number,
      at: host.now(),
      day: await host.rules.activityDay(localMs(host.now())),
    });
    if (finished || retakeUsed) {
      await finish(!finished);
    } else {
      setRetakeUsed(true);
      setPhase({ name: "short", reached_ms: reached });
    }
  }, [finish, host, lesson.number, lesson.track, retakeUsed, speed]);

  const start = async () => {
    const live = stream?.getTracks().every((t) => t.readyState === "live")
      ? stream
      : await connect();
    if (!live) return;
    const before = (await host.store.progress()).find((p) => p.lesson === lesson.number);
    if (!before?.opened_on) {
      await host.store.setProgress({
        lesson: lesson.number,
        opened_on: localDay(host.now()),
        done_on: null,
      });
    }
    await host.store.logEvent({
      name: "lesson_started",
      lesson: lesson.number,
      at: host.now(),
      day: await host.rules.activityDay(localMs(host.now())),
    });
    take.current = startTake(live, () => void stop());
    setElapsed(0);
    setPhase({ name: "recording" });
  };

  // The timer, and the stop at the maximum.
  useEffect(() => {
    if (phase.name !== "recording") return;
    const tick = setInterval(() => {
      const t = take.current;
      if (!t) return;
      const ms = (performance.now() - t.started) * speed;
      setElapsed(ms);
      if (ms >= BASELINE_MAX_MS) void stop();
    }, 200);
    return () => clearInterval(tick);
  }, [phase.name, speed, stop]);

  const recording = phase.name === "recording";
  const canStop = elapsed >= BASELINE_MIN_MS;

  return (
    <section className="space-y-4" data-practice-lesson={lesson.number}>
      <button type="button" className={ghost} onClick={onBack} disabled={recording}>
        <ArrowLeft size={14} /> All lessons
      </button>
      <header className="space-y-1">
        <p className="text-xs text-ink-3">Lesson {lesson.number}</p>
        <h2 className="text-xl font-semibold">{lesson.title}</h2>
        <p className="text-sm text-ink-2">{lesson.summary}</p>
      </header>

      {phase.name === "sealed" ? (
        <div className="space-y-3 rounded-lg border border-line p-4" data-sealed>
          <p className="flex items-center gap-2 font-medium">
            <Lock size={16} /> Sealed
          </p>
          <p className="text-sm text-ink-2">
            {phase.partial
              ? "This take ended early, so it's kept as it is. "
              : "Your baseline is saved on this device. "}
            You'll watch it for the first time in lesson {lesson.number + 1}, through one thing to
            look for.
          </p>
          <button type="button" className={primary} onClick={onBack}>
            Back to lessons
          </button>
        </div>
      ) : (
        <>
          <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-black sm:aspect-video">
            {stream && (
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${lesson.camera === "back" && host.platform === "iphone" ? "" : "-scale-x-100"}`}
              />
            )}
            {lesson.framing && <FramingGuide framing={lesson.framing} />}
            {recording && (
              <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 text-sm text-white">
                <span
                  className="flex items-center gap-1.5 rounded bg-black/50 px-2 py-0.5"
                  data-recording
                >
                  <Circle size={10} className="fill-red-500 text-red-500" /> {clock(elapsed)} /{" "}
                  {clock(BASELINE_MAX_MS)}
                </span>
              </div>
            )}
            {recording && (
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                <div
                  className="h-full bg-logo-primary transition-[width] duration-200"
                  style={{ width: `${Math.min(100, (elapsed / BASELINE_MAX_MS) * 100)}%` }}
                />
              </div>
            )}
            {cameraError && (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">
                {cameraError === "blocked"
                  ? `Marshmemos can't use the camera. ${cameraHelp(host.platform)}`
                  : `The camera didn't start: ${cameraError}`}
              </div>
            )}
          </div>

          {lesson.prompt && (
            <div className="rounded-lg border border-line p-4">
              <p className="text-xs text-ink-3">Talk about</p>
              <p className="mt-1">{lesson.prompt}</p>
            </div>
          )}

          {phase.name === "setup" && (
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-2">
              {lesson.setup.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}

          {phase.name === "short" && (
            <p className="rounded-lg bg-warning-wash p-3 text-sm" data-short>
              That take ended at {clock(phase.reached_ms)}, under a minute, so it doesn't count as
              your baseline. You have one technical retake; the unfinished take is kept.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {recording ? (
              <>
                <button
                  type="button"
                  className={primary}
                  onClick={() => void stop()}
                  disabled={!canStop}
                >
                  <Square size={14} /> Stop
                </button>
                {!canStop && (
                  <span className="text-sm text-ink-3">Keep going: at least a minute</span>
                )}
              </>
            ) : (
              <button
                type="button"
                className={primary}
                onClick={() => void start()}
                disabled={phase.name === "saving" || !!cameraError}
              >
                <Circle size={14} /> {phase.name === "short" ? "Record again" : "Start recording"}
              </button>
            )}
            {phase.name === "saving" && <span className="text-sm text-ink-3">Saving…</span>}
          </div>
        </>
      )}
    </section>
  );
}
