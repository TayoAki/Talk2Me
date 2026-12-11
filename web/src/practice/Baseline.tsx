// A track's "before" video: framed, timed, recorded once and sealed until
// its first Look Back. A take that ends under a minute (the camera went
// away, the app went to the background) doesn't count, and gets one
// technical retake; the unfinished take is kept.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Circle, Lock, Square } from "lucide-react";
import { BASELINE_MAX_MS, BASELINE_MIN_MS, voiceOnlyOk } from "./lessons";

/** How long this baseline must run and may run. */
const limits = (lesson: Lesson) =>
  lesson.recordMs ?? { min: BASELINE_MIN_MS, max: BASELINE_MAX_MS };
import { CameraProblem, SpaceWarning, cameraErrorOf } from "./CameraProblem";
import { AmbientCheck } from "./AmbientCheck";
import { clockSpeed, closeCamera, isAudioOnly, openCamera, startTake, type Take } from "./camera";
import { OverlayControls, OverlayPanel, OverlayTop, overlayNote } from "./RecorderOverlay";
import { VoiceOnly } from "./VoiceOnly";
import { FramingCheck } from "./coach/FramingCheck";
import { FramingGuide } from "./FramingGuide";
import { useHost } from "./host";
import { sinceFor } from "./seasons";
import { SeatingSwitch } from "./seating";
import { localDay, localMs } from "./rules";
import type { Lesson, Progress } from "./types";
import { clock, ghost, primary } from "./ui";

type Phase =
  | { name: "setup" }
  | { name: "recording" }
  | { name: "short"; reached_ms: number }
  | { name: "saving" }
  | { name: "sealed"; partial: boolean };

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
  const { min: minMs, max: maxMs } = limits(lesson);

  const connect = useCallback(async () => {
    setCameraError(null);
    try {
      const s = await openCamera(lesson.camera ?? "front", { audioOnly: voiceOnlyOk(lesson) });
      setStream(s);
      return s;
    } catch (e) {
      setCameraError(cameraErrorOf(e));
      return null;
    }
  }, [lesson]);

  useEffect(() => {
    void connect();
    // An unfinished take from before, this season, means the retake is already used.
    void (async () => {
      const since = await sinceFor(host, lesson.track);
      const vids = await host.store.videos(lesson.number);
      setRetakeUsed(
        vids.some((x) => x.kind === "baseline" && x.status === "partial" && x.created_at >= since),
      );
    })();
  }, [connect, host, lesson.number, lesson.track]);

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
    const finished = reached >= minMs;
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
        ...(isAudioOnly(stream) ? { audio_only: true } : {}),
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
  }, [finish, host, lesson.number, lesson.track, minMs, retakeUsed, speed, stream]);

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
      if (ms >= maxMs) void stop();
    }, 200);
    return () => clearInterval(tick);
  }, [maxMs, phase.name, speed, stop]);

  const recording = phase.name === "recording";
  const canStop = elapsed >= minMs;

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
          <div
            className={`relative overflow-hidden rounded-lg bg-black ${isAudioOnly(stream) ? "h-96" : "aspect-[3/4] sm:aspect-video"}`}
          >
            {stream && (
              <video
                ref={video}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${lesson.camera === "back" && host.platform === "iphone" ? "" : "-scale-x-100"}`}
              />
            )}
            {isAudioOnly(stream) ? (
              <VoiceOnly />
            ) : (
              <>
                {lesson.framing && <FramingGuide framing={lesson.framing} />}
                {lesson.framing && stream && (
                  <FramingCheck framing={lesson.framing} video={video} paused={recording} />
                )}
              </>
            )}
            <OverlayTop>
              {recording && (
                <span
                  className="flex items-center gap-1.5 rounded bg-black/50 px-2 py-0.5 text-sm text-white"
                  data-recording
                >
                  <Circle size={10} className="fill-red-500 text-red-500" /> {clock(elapsed)} /{" "}
                  {clock(maxMs)}
                </span>
              )}
              {lesson.prompt && (
                <OverlayPanel data-prompt>
                  <p className="text-xs text-white/70">Talk about</p>
                  <p className="mt-1">{lesson.prompt}</p>
                </OverlayPanel>
              )}
            </OverlayTop>
            <OverlayControls>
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
                  {!canStop && <span className={overlayNote}>Keep going: at least a minute</span>}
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
              {phase.name === "saving" && <span className={overlayNote}>Saving…</span>}
            </OverlayControls>
            {recording && (
              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                <div
                  className="h-full bg-logo-primary transition-[width] duration-200"
                  style={{ width: `${Math.min(100, (elapsed / maxMs) * 100)}%` }}
                />
              </div>
            )}
            {cameraError && <CameraProblem error={cameraError} onRetry={() => void connect()} />}
          </div>

          {phase.name === "setup" && <SpaceWarning />}

          {phase.name === "setup" && voiceOnlyOk(lesson) && <AmbientCheck stream={stream} />}
          {phase.name === "setup" && <SeatingSwitch lesson={lesson} />}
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
        </>
      )}
    </section>
  );
}
