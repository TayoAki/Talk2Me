// Stretch: the guided practice. Cards say what to do now (an emotion, a
// volume level, a speed); the script stays on the teleprompter; one clip is
// recorded with a mark where each card starts. The facial-expression lesson
// takes selfies instead: seven, a warm-up, then seven more.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Camera, ChevronRight, Circle, EyeOff, Square } from "lucide-react";
import { CameraProblem, SpaceWarning, cameraErrorOf } from "./CameraProblem";
import { AmbientCheck } from "./AmbientCheck";
import { closeCamera, isAudioOnly, openCamera, startTake, type Take } from "./camera";
import {
  OverlayControls,
  OverlayPanel,
  OverlayTop,
  overlayButton,
  overlayNote,
} from "./RecorderOverlay";
import { VoiceOnly } from "./VoiceOnly";
import { FramingCheck } from "./coach/FramingCheck";
import { FramingGuide } from "./FramingGuide";
import { useHost } from "./host";
import { sinceFor } from "./seasons";
import { SeatingSwitch } from "./seating";
import { voiceOnlyOk } from "./lessons";
import { localMs } from "./rules";
import type { Lesson, StretchSpec } from "./types";
import { clock, primary, secondary } from "./ui";

const SCRIPT_SIZES = ["text-base", "text-lg", "text-2xl", "text-3xl"];

/** A script with its pause marks drawn as beats. */
export function Script({ text, size = 1 }: { text: string; size?: number }) {
  const parts = text.split(/(\/{1,3})/);
  return (
    <p className={`${SCRIPT_SIZES[size] ?? "text-lg"} leading-relaxed`} data-script>
      {parts.map((p, i) =>
        /^\/{1,3}$/.test(p) ? (
          <span
            key={i}
            className="mx-0.5 font-semibold text-logo-primary"
            title={`${p.length}-beat pause`}
          >
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

function useCamera(facing: "front" | "back", audioOnly = false) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const connect = useCallback(async () => {
    setError(null);
    try {
      const s = await openCamera(facing, { audioOnly });
      setStream(s);
      return s;
    } catch (e) {
      setError(cameraErrorOf(e));
      return null;
    }
  }, [facing, audioOnly]);
  useEffect(() => {
    void connect();
  }, [connect]);
  useEffect(() => () => closeCamera(stream), [stream]);
  return { stream, error, connect };
}

/** The teleprompter, on the preview, with its text size kept between lessons. */
function ScriptPanel({ text }: { text: string }) {
  const host = useHost();
  const [size, setSize] = useState<number | null>(null);
  useEffect(() => {
    void host.store.settings().then((s) => setSize(s.script_size ?? 1));
  }, [host]);
  if (size === null) return null;
  const change = (by: number) => {
    const next = Math.max(0, Math.min(SCRIPT_SIZES.length - 1, size + by));
    setSize(next);
    void host.store.settings().then((s) => host.store.saveSettings({ ...s, script_size: next }));
  };
  return (
    <div data-script-size={size}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-xs text-white/70">Read</p>
        <div className="flex gap-1" role="group" aria-label="Text size">
          <button
            type="button"
            className={overlayButton}
            onClick={() => change(-1)}
            disabled={size === 0}
            aria-label="Smaller text"
          >
            A−
          </button>
          <button
            type="button"
            className={overlayButton}
            onClick={() => change(1)}
            disabled={size === SCRIPT_SIZES.length - 1}
            aria-label="Larger text"
          >
            A+
          </button>
        </div>
      </div>
      <Script text={text} size={size} />
    </div>
  );
}

function Preview({
  stream,
  mirror,
  hidden,
  lesson,
  videoRef,
  recording,
  children,
}: {
  stream: MediaStream | null;
  mirror: boolean;
  hidden: boolean;
  lesson: Lesson;
  videoRef: RefObject<HTMLVideoElement>;
  /** While recording, the framing check stops. */
  recording?: boolean;
  children?: ReactNode;
}) {
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream, videoRef, hidden]);
  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-black ${isAudioOnly(stream) ? "h-96" : "aspect-[3/4] sm:aspect-video"}`}
    >
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`h-full w-full object-cover ${mirror ? "-scale-x-100" : ""} ${hidden ? "invisible" : ""}`}
        />
      )}
      {isAudioOnly(stream) ? (
        <VoiceOnly />
      ) : (
        <>
          {hidden && (
            <div className="pointer-events-none absolute top-3 right-3 z-[1]" data-self-view-off>
              <span className={`${overlayNote} flex items-center gap-1.5`}>
                <EyeOff size={14} /> Self-view is off: look at the script
              </span>
            </div>
          )}
          {lesson.framing && !hidden && <FramingGuide framing={lesson.framing} />}
          {lesson.framing && stream && (
            <FramingCheck framing={lesson.framing} video={videoRef} paused={recording || hidden} />
          )}
        </>
      )}
      {children}
    </div>
  );
}

export function Stretch({
  lesson,
  onDone,
  script,
}: {
  lesson: Lesson;
  onDone: () => void;
  /** A script written in the lesson (a story), in place of the lesson's own. */
  script?: string;
}) {
  const spec = lesson.stretch as StretchSpec;
  return spec.kind === "photos" ? (
    <PhotoStretch lesson={lesson} spec={spec} onDone={onDone} />
  ) : (
    <CardStretch lesson={lesson} spec={script ? { ...spec, script } : spec} onDone={onDone} />
  );
}

function CardStretch({
  lesson,
  spec,
  onDone,
}: {
  lesson: Lesson;
  spec: Extract<StretchSpec, { kind: "cards" }>;
  onDone: () => void;
}) {
  const host = useHost();
  const facing = lesson.camera ?? "front";
  const { stream, error, connect } = useCamera(facing, voiceOnlyOk(lesson));
  const video = useRef<HTMLVideoElement>(null);
  const take = useRef<Take | null>(null);
  const marks = useRef<number[]>([]);
  const [card, setCard] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const mirror = !(facing === "back" && host.platform === "iphone");

  const finish = useCallback(
    async (cut: boolean) => {
      const t = take.current;
      if (!t) return;
      take.current = null;
      setSaving(true);
      const { blob, duration_ms, mime } = await t.stop();
      await host.store.addVideo(
        {
          lesson: lesson.number,
          track: lesson.track,
          kind: "stretch",
          created_at: host.now(),
          duration_ms,
          sealed: false,
          opened_early: false,
          status: cut ? "partial" : "complete",
          retake: false,
          mime,
          marks: marks.current,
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
      setSaving(false);
      setCard(null);
      if (cut) setInterrupted(true);
      else onDone();
    },
    [host, lesson.number, lesson.track, onDone, stream],
  );

  const start = async () => {
    const live = stream?.getTracks().every((t) => t.readyState === "live")
      ? stream
      : await connect();
    if (!live) return;
    setInterrupted(false);
    marks.current = [0];
    take.current = startTake(live, () => void finish(true));
    setElapsed(0);
    setCard(0);
  };

  const next = () => {
    const t = take.current;
    if (!t || card === null) return;
    if (card + 1 >= spec.cards.length) {
      void finish(false);
      return;
    }
    marks.current.push(Math.round(performance.now() - t.started));
    setCard(card + 1);
  };

  useEffect(() => {
    if (card === null) return;
    const tick = setInterval(() => {
      if (take.current) setElapsed(performance.now() - take.current.started);
    }, 250);
    return () => clearInterval(tick);
  }, [card]);

  const recording = card !== null;
  const current = recording ? spec.cards[card] : null;
  return (
    <div className="space-y-4" data-stretch>
      <Preview
        stream={stream}
        mirror={mirror}
        hidden={recording && !!spec.selfViewOff}
        lesson={lesson}
        videoRef={video}
        recording={recording}
      >
        <OverlayTop>
          {recording && (
            <span
              className="flex items-center gap-1.5 rounded bg-black/50 px-2 py-0.5 text-sm text-white"
              data-recording
            >
              <Circle size={10} className="fill-red-500 text-red-500" /> {clock(elapsed)}
            </span>
          )}
          {(current || spec.script) && (
            <OverlayPanel data-card={current ? (card ?? undefined) : undefined}>
              {current && (
                <div className={spec.script ? "mb-2 border-b border-white/20 pb-2" : ""}>
                  <p className="text-xs text-white/70">
                    {card! + 1} of {spec.cards.length}
                  </p>
                  <p className="text-2xl font-semibold">{current.title}</p>
                  {current.say && <p className="mt-1 text-sm text-white/80">{current.say}</p>}
                </div>
              )}
              {spec.script && <ScriptPanel text={spec.script} />}
            </OverlayPanel>
          )}
        </OverlayTop>
        <OverlayControls>
          {recording ? (
            <button type="button" className={primary} onClick={next}>
              {card! + 1 >= spec.cards.length ? (
                <>
                  <Square size={14} /> Finish
                </>
              ) : (
                <>
                  Next card <ChevronRight size={14} />
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              className={primary}
              onClick={() => void start()}
              disabled={saving || !!error}
            >
              <Circle size={14} /> {interrupted ? "Record again" : "Start recording"}
            </button>
          )}
          {saving && <span className={overlayNote}>Saving…</span>}
        </OverlayControls>
        {error && <CameraProblem error={error} onRetry={() => void connect()} />}
      </Preview>

      {interrupted && (
        <p className="rounded-lg bg-warning-wash p-3 text-sm" data-interrupted>
          That take stopped early. It's kept in your library; record it again when you're ready.
        </p>
      )}

      {!recording && (
        <ol className="flex flex-wrap gap-1.5 text-xs text-ink-3">
          {spec.cards.map((c, i) => (
            <li key={`${c.title}-${i}`} className="rounded-full border border-line px-2 py-0.5">
              {c.title}
            </li>
          ))}
        </ol>
      )}
      {!recording && <SpaceWarning />}
      {!recording && <SeatingSwitch lesson={lesson} />}
      {!recording && lesson.track === "voice" && <AmbientCheck stream={stream} />}
      {!recording && spec.before && (
        <div className="rounded-lg border border-line p-4">
          <p className="mb-2 text-sm font-medium">First</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-2">
            {spec.before.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function PhotoStretch({
  lesson,
  spec,
  onDone,
}: {
  lesson: Lesson;
  spec: Extract<StretchSpec, { kind: "photos" }>;
  onDone: () => void;
}) {
  const host = useHost();
  const { stream, error, connect } = useCamera("front");
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<"cold" | "warmup" | "warm">("cold");
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const since = await sinceFor(host, lesson.track);
      const photos = (await host.store.photos(lesson.number)).filter((p) => p.at >= since);
      const cold = photos.filter((p) => p.phase === "cold").length;
      const warm = photos.filter((p) => p.phase === "warm").length;
      if (cold < spec.cards.length) {
        setPhase("cold");
        setIndex(cold);
      } else if (warm === 0) {
        setPhase("warmup");
      } else {
        setPhase("warm");
        setIndex(warm);
      }
    })();
  }, [host, lesson.number, lesson.track, spec.cards.length]);

  const snap = async () => {
    const v = video.current;
    if (!v || phase === "warmup") return;
    setBusy(true);
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth || 640;
    canvas.height = v.videoHeight || 480;
    const g = canvas.getContext("2d")!;
    // A selfie is kept as the person saw it: mirrored.
    g.translate(canvas.width, 0);
    g.scale(-1, 1);
    g.drawImage(v, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b ?? new Blob()), "image/jpeg", 0.85),
    );
    await host.store.addPhoto({ lesson: lesson.number, phase, card: index, at: host.now() }, blob);
    await host.store.logEvent({
      name: "step_done",
      lesson: lesson.number,
      at: host.now(),
      day: await host.rules.activityDay(localMs(host.now())),
    });
    setBusy(false);
    if (index + 1 < spec.cards.length) setIndex(index + 1);
    else if (phase === "cold") setPhase("warmup");
    else onDone();
  };

  const card = spec.cards[index];
  return (
    <div className="space-y-4" data-photos={phase}>
      <Preview stream={stream} mirror hidden={false} lesson={lesson} videoRef={video}>
        {error && <CameraProblem error={error} onRetry={() => void connect()} />}
      </Preview>
      {phase === "warmup" ? (
        <div className="space-y-3 rounded-lg border border-line p-4">
          <p className="font-medium">Warm up your face</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-2">
            {spec.warmUp.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <button
            type="button"
            className={primary}
            onClick={() => {
              setPhase("warm");
              setIndex(0);
            }}
          >
            Take them again
          </button>
        </div>
      ) : (
        <>
          <div
            className="rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-4"
            data-card={index}
          >
            <p className="text-xs text-ink-3">
              {phase === "cold" ? "Before the warm-up" : "After the warm-up"} · {index + 1} of{" "}
              {spec.cards.length}
            </p>
            <p className="text-2xl font-semibold">{card.title}</p>
            {card.say && <p className="mt-1 text-sm text-ink-2">{card.say}</p>}
          </div>
          <button
            type="button"
            className={secondary}
            onClick={() => void snap()}
            disabled={busy || !stream}
          >
            <Camera size={14} /> Take the selfie
          </button>
        </>
      )}
    </div>
  );
}
