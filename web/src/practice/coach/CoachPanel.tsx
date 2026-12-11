// The coach's card in Look Back and Compare: measures the recording through
// the lesson's lens with models that run on the device. The first time, it
// says which model it needs and how big it is, and downloads it once. The
// coach can be wrong; your own counts win.
import { useEffect, useState } from "react";
import { ScanEye } from "lucide-react";
import { useHost } from "../host";
import { secondary } from "../ui";
import { analyze, LENS_MODELS, type CoachLens, type CoachReport } from "./analyze";
import { COACH_MODELS, downloadModel, missingModels, type CoachModel } from "./vision";

export const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;

export function CoachPanel({
  lenses,
  blob,
  durationMs,
  onReport,
}: {
  lenses: CoachLens[];
  blob: Blob | undefined;
  durationMs: number | undefined;
  onReport: (report: CoachReport) => void;
}) {
  const host = useHost();
  const needed = [...new Set(lenses.flatMap((l) => LENS_MODELS[l]))];
  const [missing, setMissing] = useState<CoachModel[] | null>(null);
  const [state, setState] = useState<
    | { name: "idle" }
    | { name: "working"; note: string; fraction: number }
    | { name: "done"; report: CoachReport }
    | { name: "failed"; message: string }
  >({ name: "idle" });
  useEffect(() => {
    void missingModels(host.store, needed).then(setMissing);
    // The lenses are fixed for a lesson.
  }, [host.store]); // eslint-disable-line react-hooks/exhaustive-deps

  if (missing === null) return null;
  const download = missing.reduce((n, m) => n + COACH_MODELS[m].bytes, 0);

  const run = async () => {
    if (!blob) return;
    try {
      for (const [i, model] of missing.entries()) {
        await downloadModel(host.store, model, (f) =>
          setState({
            name: "working",
            note: `Downloading the ${COACH_MODELS[model].title} model (${i + 1} of ${missing.length})`,
            fraction: f,
          }),
        );
      }
      setMissing([]);
      setState({ name: "working", note: "Watching your recording", fraction: 0 });
      const report = await analyze(host.store, blob, durationMs ?? 90_000, lenses, (f) =>
        setState({ name: "working", note: "Watching your recording", fraction: f }),
      );
      setState({ name: "done", report });
      onReport(report);
    } catch (e) {
      setState({ name: "failed", message: (e as Error).message });
    }
  };

  if (state.name === "working") {
    return (
      <div
        className="space-y-2 rounded-lg border border-line p-3"
        data-coach="working"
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
  if (state.name === "done") {
    const entries = Object.entries(state.report.measures);
    return (
      <div className="space-y-2 rounded-lg border border-line p-3" data-coach="done">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <ScanEye size={15} className="text-logo-primary" /> What the coach measured
        </p>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          {entries.map(([name, value]) => (
            <div key={name} className="contents" data-measure={name}>
              <dt className="text-ink-2">{name}</dt>
              <dd className="text-right font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {state.report.notes.map((n) => (
          <p key={n} className="text-xs text-ink-3">
            {n}
          </p>
        ))}
        <p className="text-xs text-ink-3">
          The coach can be wrong. Where it fills a counter in, change it if you saw it differently.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-lg border border-line p-3" data-coach="idle">
      <p className="text-sm text-ink-2">
        The coach watches the recording on this device and measures what this lesson looks at.
        {missing.length > 0 &&
          ` The first time, it downloads the ${missing.map((m) => COACH_MODELS[m].title).join(" and ")} model (${megabytes(download)}).`}
      </p>
      <button type="button" className={secondary} onClick={() => void run()} disabled={!blob}>
        <ScanEye size={14} /> Measure with the coach
      </button>
      {state.name === "failed" && (
        <p className="text-sm text-ink-3" role="status" data-coach-error>
          The coach didn't finish ({state.message}). Your own counts still work.
        </p>
      )}
    </div>
  );
}
