// Lesson 6's transcript: every word as the speech model heard it, ums kept,
// with the sounds that aren't words and the words used as filler marked.
// Tapping one jumps the video there. The counts start the lesson's counters;
// speech models miss some ums, so the counters stay yours to correct.
import { useState } from "react";
import { FileText } from "lucide-react";
import { to16kMono } from "./audio";
import { useHost } from "./host";
import type { FillerHit, TimedWord } from "./types";
import { secondary } from "./ui";

/** Words people use as filler, for the second pass. */
export const FILLER_WORDS = [
  "like",
  "you know",
  "so",
  "basically",
  "actually",
  "literally",
  "i mean",
  "kind of",
  "sort of",
  "right",
];

export interface TranscriptCounts {
  nonWords: number;
  fillers: number;
}

export function TranscriptPanel({
  blob,
  onCounts,
  onSeek,
}: {
  blob: Blob | undefined;
  onCounts: (counts: TranscriptCounts) => void;
  onSeek?: (ms: number) => void;
}) {
  const host = useHost();
  const [state, setState] = useState<
    | { name: "idle" }
    | { name: "working"; note: string; fraction: number }
    | { name: "done"; words: TimedWord[]; hits: FillerHit[] }
    | { name: "failed"; message: string }
  >({ name: "idle" });

  if (!host.transcribe) return null;
  const run = async () => {
    if (!blob) return;
    setState({ name: "working", note: "Reading the sound", fraction: 0 });
    try {
      const samples = await to16kMono(blob);
      const words = await host.transcribe!(samples, (note, fraction) =>
        setState({ name: "working", note, fraction }),
      );
      const hits = await host.rules.fillers(words, FILLER_WORDS);
      setState({ name: "done", words, hits });
      onCounts({
        nonWords: hits.filter((h) => h.kind === "non_word").length,
        fillers: hits.filter((h) => h.kind === "filler").length,
      });
    } catch (e) {
      const raw = (e as Error).message ?? String(e);
      setState({
        name: "failed",
        message: /not loaded|no model|no_engine/i.test(raw)
          ? "There's no speech model yet. Download one in Models, then try again."
          : `The transcript didn't finish (${raw}).`,
      });
    }
  };

  if (state.name === "idle" || state.name === "failed") {
    return (
      <div className="space-y-2 rounded-lg border border-line p-3" data-transcript="idle">
        <p className="text-sm text-ink-2">
          A transcript marks every um and filler word, and counts them for you. It's made on this
          device.
        </p>
        <button type="button" className={secondary} onClick={() => void run()} disabled={!blob}>
          <FileText size={14} /> Make a transcript
        </button>
        {state.name === "failed" && (
          <p className="text-sm text-ink-3" role="status" data-transcript-error>
            {state.message} You can still count by tapping.
          </p>
        )}
      </div>
    );
  }
  if (state.name === "working") {
    return (
      <div
        className="space-y-2 rounded-lg border border-line p-3"
        data-transcript="working"
        role="status"
      >
        <p className="text-sm text-ink-2">{state.note}…</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-wash">
          <div
            className="h-full bg-logo-primary transition-[width]"
            style={{ width: `${Math.round(state.fraction * 100)}%` }}
          />
        </div>
      </div>
    );
  }

  const { words, hits } = state;
  const kindAt = new Map<number, FillerHit["kind"]>();
  for (const h of hits) for (let i = h.word; i < h.word + h.words; i++) kindAt.set(i, h.kind);
  const nonWords = hits.filter((h) => h.kind === "non_word").length;
  const fillers = hits.filter((h) => h.kind === "filler").length;
  return (
    <div className="space-y-2 rounded-lg border border-line p-3" data-transcript="done">
      <p className="text-sm">
        <span className="font-medium" data-non-words={nonWords}>
          {nonWords} {nonWords === 1 ? "non-word" : "non-words"}
        </span>{" "}
        and{" "}
        <span className="font-medium" data-fillers={fillers}>
          {fillers} filler {fillers === 1 ? "word" : "words"}
        </span>{" "}
        in the transcript. Speech models miss some ums, so the counters start here; change them if
        you heard more.
      </p>
      {words.length === 0 ? (
        <p className="text-sm text-ink-3">No speech was found in this recording.</p>
      ) : (
        <p className="max-h-56 overflow-y-auto text-sm leading-7" data-transcript-text>
          {words.map((w, i) => {
            const kind = kindAt.get(i);
            const text = `${w.text} `;
            if (!kind) return <span key={i}>{text}</span>;
            return (
              <button
                key={i}
                type="button"
                onClick={() => onSeek?.(w.start_ms)}
                className={`cursor-pointer rounded px-0.5 ${kind === "non_word" ? "bg-warning-wash font-medium" : "bg-logo-primary/15"}`}
                title={onSeek ? "Play from here" : undefined}
                data-hit={kind}
              >
                {text}
              </button>
            );
          })}
        </p>
      )}
      <p className="flex flex-wrap gap-3 text-xs text-ink-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-warning-wash ring-1 ring-line" /> Non-words
          (um, uh)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-logo-primary/15 ring-1 ring-line" /> Filler
          words
        </span>
      </p>
    </div>
  );
}
