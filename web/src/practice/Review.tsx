// Looking at a recording through the lesson's lens: what to look for, tap
// counters and a gut guess from 1 to 10. Used for the baseline (Look Back)
// and again for the practice clip (Compare).
import { useEffect, useState } from "react";
import { AudioLines, Minus, Plus } from "lucide-react";
import { measureSilences } from "./audio";
import { ModeSwitch, Player } from "./Player";
import { TranscriptPanel } from "./Transcript";
import { CoachPanel } from "./coach/CoachPanel";
import type { LookSpec, PlayMode, Review as ReviewRecord } from "./types";
import { primary, secondary } from "./ui";

/** Lesson 6's counters the transcript fills in. */
const NON_WORDS = "Non-words (um, uh)";
const FILLERS = "Filler words (like, so)";

export function ReviewPanel({
  look,
  blob,
  label,
  saveLabel,
  hidePlayer = false,
  durationMs,
  onSave,
}: {
  look: LookSpec;
  blob: Blob | undefined;
  label: string;
  saveLabel: string;
  /** The recording is already on screen (Compare). */
  hidePlayer?: boolean;
  /** The recording's length, for the coach. */
  durationMs?: number;
  onSave: (r: Pick<ReviewRecord, "counts" | "guess" | "notes" | "measures">) => Promise<void>;
}) {
  const [mode, setMode] = useState<PlayMode>(look.modes[0] ?? "normal");
  const [counts, setCounts] = useState<Record<string, number>>(
    Object.fromEntries((look.counters ?? []).map((c) => [c, 0])),
  );
  const [guess, setGuess] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const bump = (name: string, by: number) =>
    setCounts((c) => ({ ...c, [name]: Math.max(0, (c[name] ?? 0) + by) }));
  // Silences are measured from the sound; the count stays yours to correct.
  const [measured, setMeasured] = useState<number | null>(null);
  const [seek, setSeek] = useState<number | undefined>();
  const [measures, setMeasures] = useState<Record<string, number> | undefined>();
  useEffect(() => {
    const counter = look.measureSilences;
    if (!counter || !blob) return;
    let live = true;
    measureSilences(blob)
      .then((n) => {
        if (!live) return;
        setMeasured(n);
        setCounts((c) => (c[counter] ? c : { ...c, [counter]: n }));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [blob, look.measureSilences]);

  return (
    <div className="space-y-4">
      {!hidePlayer && (
        <>
          <ModeSwitch modes={look.modes} mode={mode} onChange={setMode} />
          <Player blob={blob} mode={mode} label={label} seekTo={seek} />
        </>
      )}
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {look.questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
      {(look.counters ?? []).length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2" data-counters>
          {(look.counters ?? []).map((name) => (
            <div
              key={name}
              className="flex items-center justify-between gap-2 rounded-lg border border-line p-2"
            >
              <span className="text-sm">{name}</span>
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  className={`${secondary} px-2`}
                  aria-label={`One fewer: ${name}`}
                  onClick={() => bump(name, -1)}
                >
                  <Minus size={14} />
                </button>
                <span className="w-7 text-center tabular-nums" data-count={name}>
                  {counts[name] ?? 0}
                </span>
                <button
                  type="button"
                  className={`${primary} px-2`}
                  aria-label={`Count: ${name}`}
                  onClick={() => bump(name, 1)}
                >
                  <Plus size={14} />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
      {measured !== null && (
        <p className="flex items-start gap-2 text-xs text-ink-3" data-measured-silences={measured}>
          <AudioLines size={14} className="mt-px shrink-0" />
          Measured from the sound: {measured} {measured === 1 ? "silence" : "silences"} of a second
          or more. The counter starts there; change it if you heard it differently.
        </p>
      )}
      {look.coach && (
        <CoachPanel
          lenses={look.coach}
          blob={blob}
          durationMs={durationMs}
          onReport={(report) => {
            setMeasures(report.measures);
            setCounts((c) => {
              const next = { ...c };
              for (const [counter, measure] of Object.entries(look.coachCounters ?? {})) {
                if (!next[counter] && report.measures[measure] !== undefined) {
                  next[counter] = report.measures[measure];
                }
              }
              return next;
            });
          }}
        />
      )}
      {look.fillers && (
        <TranscriptPanel
          blob={blob}
          onSeek={hidePlayer ? undefined : setSeek}
          onCounts={({ nonWords, fillers }) =>
            setCounts((c) => ({
              ...c,
              [NON_WORDS]: c[NON_WORDS] || nonWords,
              [FILLERS]: c[FILLERS] || fillers,
            }))
          }
        />
      )}
      <fieldset className="space-y-2">
        <legend className="text-sm">{look.guess}</legend>
        <div className="grid max-w-md grid-cols-10 gap-1" role="radiogroup" aria-label={look.guess}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={guess === n}
              onClick={() => setGuess(n)}
              className={`h-9 min-w-0 cursor-pointer rounded-md border text-sm tabular-nums ${guess === n ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1 text-sm">
        <span className="text-ink-3">What you noticed (optional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-md border border-line-strong bg-background p-2"
        />
      </label>
      <button
        type="button"
        className={primary}
        disabled={guess === null || saving}
        onClick={async () => {
          setSaving(true);
          await onSave({ counts, guess, notes, measures });
          setSaving(false);
        }}
      >
        {saveLabel}
      </button>
    </div>
  );
}
