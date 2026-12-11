// Before a voice lesson: two seconds of the room's sound, to say whether
// it's quiet enough to judge your voice later. It never blocks recording.
import { useCallback, useEffect, useState } from "react";
import { Check, Volume2 } from "lucide-react";
import { ghost } from "./ui";

const LISTEN_MS = 2_000;
const STEP_MS = 100;
/** Louder than this, as recorded, the room is noisy. */
export const NOISY_DBFS = -50;

type State = { name: "checking" } | { name: "done"; db: number } | { name: "off" };

/** The median loudness of the stream's sound over two seconds, in dBFS. */
async function roomLevel(stream: MediaStream): Promise<number | null> {
  const Ctx =
    window.AudioContext ??
    (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx || stream.getAudioTracks().length === 0) return null;
  const ctx = new Ctx();
  try {
    if (ctx.state === "suspended") await ctx.resume().catch(() => undefined);
    if (ctx.state !== "running") return null;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const levels: number[] = [];
    for (let t = 0; t < LISTEN_MS; t += STEP_MS) {
      await new Promise((r) => setTimeout(r, STEP_MS));
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length);
      levels.push(20 * Math.log10(Math.max(rms, 1e-6)));
    }
    levels.sort((a, b) => a - b);
    return Math.round(levels[Math.floor(levels.length / 2)]);
  } finally {
    void ctx.close();
  }
}

export function AmbientCheck({ stream }: { stream: MediaStream | null }) {
  const [state, setState] = useState<State>({ name: "checking" });
  const check = useCallback(async () => {
    if (!stream) return;
    setState({ name: "checking" });
    try {
      const db = await roomLevel(stream);
      setState(db === null ? { name: "off" } : { name: "done", db });
    } catch {
      setState({ name: "off" });
    }
  }, [stream]);
  useEffect(() => {
    void check();
  }, [check]);

  if (!stream || state.name === "off") return null;
  if (state.name === "checking") {
    return (
      <p
        className="flex items-center gap-2 text-sm text-ink-3"
        data-ambient="checking"
        role="status"
      >
        <Volume2 size={15} /> Checking the room's sound: stay quiet for two seconds…
      </p>
    );
  }
  const noisy = state.db > NOISY_DBFS;
  return noisy ? (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-warning-wash p-3 text-sm"
      data-ambient="noisy"
      role="status"
    >
      <span className="flex-1">
        It's noisy here (about {state.db} dB). A quieter room, or the microphone closer, makes your
        voice easier to judge later.
      </span>
      <button type="button" className={ghost} onClick={() => void check()}>
        Check again
      </button>
    </div>
  ) : (
    <p className="flex items-center gap-2 text-sm text-ink-3" data-ambient="quiet" role="status">
      <Check size={15} className="text-logo-primary" /> Quiet enough to record
    </p>
  );
}
