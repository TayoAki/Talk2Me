// Sparks: moments that moved you, kept while they're fresh, as a line of
// text and, if you like, a short voice memo. Open from day one; the story
// lessons build on them. Adding one counts for the streak.
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Sparkles, Square, Trash2 } from "lucide-react";
import { useHost } from "./host";
import { localMs } from "./rules";
import type { Spark } from "./types";
import { clock, ghost, primary, secondary } from "./ui";

export const SPARK_FEELINGS = [
  "Happy",
  "Proud",
  "Moved",
  "Funny",
  "Sad",
  "Angry",
  "Afraid",
  "Surprised",
];
const MEMO_MAX_MS = 60_000;

function audioMime() {
  const options = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
  return (
    options.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ??
    ""
  );
}

function Memo({ onDone }: { onDone: (blob: Blob | null) => void }) {
  const [state, setState] = useState<"idle" | "recording" | "error">("idle");
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stop = () => recorder.current?.state === "recording" && recorder.current.stop();
  useEffect(
    () => () => {
      stop();
    },
    [],
  );
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = audioMime();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      const started = Date.now();
      const tick = setInterval(() => {
        const ms = Date.now() - started;
        setElapsed(ms);
        if (ms >= MEMO_MAX_MS) stop();
      }, 250);
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        clearInterval(tick);
        stream.getTracks().forEach((t) => t.stop());
        setState("idle");
        onDone(new Blob(chunks, { type: r.mimeType || mime }));
      };
      recorder.current = r;
      r.start(1000);
      setState("recording");
    } catch {
      setState("error");
    }
  };
  if (state === "error") {
    return (
      <p className="text-sm text-ink-3">The microphone isn't available. The note still saves.</p>
    );
  }
  return state === "recording" ? (
    <button type="button" className={secondary} onClick={stop} data-memo="recording">
      <Square size={13} className="fill-current text-error" /> Stop · {clock(elapsed)}
    </button>
  ) : (
    <button type="button" className={ghost} onClick={() => void start()} data-memo="idle">
      <Mic size={14} /> Add a voice memo
    </button>
  );
}

function AudioOf({ id }: { id: number }) {
  const host = useHost();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let u: string | null = null;
    void host.store.sparkAudio(id).then((b) => {
      if (b) setUrl((u = URL.createObjectURL(b)));
    });
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [host, id]);
  return url ? <audio src={url} controls className="h-9 w-full max-w-xs" /> : null;
}

export function Sparks({ composeFirst = false }: { composeFirst?: boolean }) {
  const host = useHost();
  const [sparks, setSparks] = useState<Spark[] | null>(null);
  const [composing, setComposing] = useState(composeFirst);
  const [text, setText] = useState("");
  const [feeling, setFeeling] = useState<string | null>(null);
  const [memo, setMemo] = useState<Blob | null>(null);
  const [memoUrl, setMemoUrl] = useState<string | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);

  const load = useCallback(async () => setSparks(await host.store.sparks()), [host]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!memo) return setMemoUrl(null);
    const u = URL.createObjectURL(memo);
    setMemoUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [memo]);

  const save = async () => {
    const at = host.now();
    await host.store.addSpark(
      { text: text.trim(), has_audio: memo !== null, emotion: feeling, at },
      memo ?? undefined,
    );
    await host.store.logEvent({
      name: "spark",
      at,
      day: await host.rules.activityDay(localMs(at)),
    });
    setText("");
    setFeeling(null);
    setMemo(null);
    setComposing(false);
    await load();
  };

  if (sparks === null) return null;
  return (
    <section className="space-y-5" data-sparks={sparks.length}>
      {composing ? (
        <form
          className="space-y-3 rounded-lg border border-line p-4"
          data-spark-form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className="block space-y-1 text-sm">
            <span className="font-medium">What happened?</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              autoFocus
              placeholder="The moment, in a line or two, while it's fresh"
              className="w-full rounded-md border border-line-strong bg-background p-2"
            />
          </label>
          <fieldset className="space-y-1">
            <legend className="text-sm text-ink-3">How did it make you feel?</legend>
            <div className="flex flex-wrap gap-1.5">
              {SPARK_FEELINGS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={feeling === f}
                  onClick={() => setFeeling(feeling === f ? null : f)}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-sm ${feeling === f ? "border-logo-primary bg-logo-primary/15 font-medium" : "border-line-strong hover:bg-wash"}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </fieldset>
          {memoUrl ? (
            <div className="flex flex-wrap items-center gap-2">
              <audio src={memoUrl} controls className="h-9 max-w-xs" />
              <button type="button" className={ghost} onClick={() => setMemo(null)}>
                Remove memo
              </button>
            </div>
          ) : (
            <Memo onDone={setMemo} />
          )}
          <div className="flex gap-2">
            <button type="submit" className={primary} disabled={!text.trim() && !memo}>
              Keep this spark
            </button>
            <button type="button" className={ghost} onClick={() => setComposing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className={primary} onClick={() => setComposing(true)} data-add-spark>
          <Sparkles size={14} /> Add a spark
        </button>
      )}

      {sparks.length === 0 ? (
        !composing && (
          <div
            className="space-y-2 rounded-lg border border-dashed border-line-strong p-6 text-center"
            data-empty="sparks"
          >
            <Sparkles size={22} className="mx-auto text-ink-3" />
            <p className="font-medium">No sparks yet</p>
            <p className="text-sm text-ink-2">
              A spark is a moment that made you feel something: a laugh, a scare, a small win. Keep
              it while it's fresh; the story lessons build on them.
            </p>
          </div>
        )
      ) : (
        <ul className="space-y-2">
          {sparks.map((s) => (
            <li
              key={s.id}
              className="space-y-2 rounded-lg border border-line p-3"
              data-spark={s.id}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs text-ink-3">
                    {new Intl.DateTimeFormat(undefined, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    }).format(s.at)}
                    {s.emotion && ` · ${s.emotion}`}
                  </p>
                  {s.text && <p className="text-sm whitespace-pre-wrap">{s.text}</p>}
                </div>
                <button
                  type="button"
                  className={ghost}
                  aria-label="Delete spark"
                  onClick={() => setRemoving(removing === s.id ? null : s.id!)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {s.has_audio && <AudioOf id={s.id!} />}
              {removing === s.id && (
                <div className="flex flex-wrap items-center gap-2 rounded-md bg-wash p-2 text-sm">
                  Delete this spark?
                  <button
                    type="button"
                    className={secondary}
                    onClick={async () => {
                      await host.store.deleteSpark(s.id!);
                      setRemoving(null);
                      await load();
                    }}
                  >
                    Delete
                  </button>
                  <button type="button" className={ghost} onClick={() => setRemoving(null)}>
                    Keep it
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
