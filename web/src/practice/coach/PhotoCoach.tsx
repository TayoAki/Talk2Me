// Lesson 10's coach: runs the face model on each selfie and shows how far
// the face moved from neutral before and after the warm-up, card by card.
import { useEffect, useState } from "react";
import { ScanEye } from "lucide-react";
import { useHost } from "../host";
import { secondary } from "../ui";
import { photoExpressions } from "./analyze";
import { megabytes } from "./CoachPanel";
import { COACH_MODELS, downloadModel, missingModels } from "./vision";

export interface PhotoPair {
  title: string;
  before?: number;
  after?: number;
}

const pct = (x: number | undefined) => (x === undefined ? "–" : `${Math.round(x * 100)}%`);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined);

export function PhotoCoach({ pairs }: { pairs: PhotoPair[] }) {
  const host = useHost();
  const [state, setState] = useState<
    | { name: "idle" }
    | { name: "working"; note: string }
    | { name: "done"; scores: { before?: number; after?: number }[] }
    | { name: "failed"; message: string }
  >({ name: "idle" });
  const [needsModel, setNeedsModel] = useState(false);
  useEffect(() => {
    void missingModels(host.store, ["face"]).then((m) => setNeedsModel(m.length > 0));
  }, [host.store]);

  const run = async () => {
    try {
      if ((await missingModels(host.store, ["face"])).length) {
        await downloadModel(host.store, "face", (f) =>
          setState({
            name: "working",
            note: `Downloading the Face model (${Math.round(f * 100)}%)`,
          }),
        );
      }
      setState({ name: "working", note: "Looking at your photos" });
      const ids = pairs.flatMap((p) => [p.before, p.after]).filter((id) => id !== undefined);
      const blobs = await Promise.all(ids.map((id) => host.store.photoBlob(id)));
      const found = ids.filter((_, i) => blobs[i]);
      const scores = await photoExpressions(
        host.store,
        blobs.filter((b): b is Blob => !!b),
      );
      const scoreOf = (id: number | undefined) => {
        const i = id === undefined ? -1 : found.indexOf(id);
        return i < 0 ? undefined : scores[i];
      };
      setState({
        name: "done",
        scores: pairs.map((p) => ({ before: scoreOf(p.before), after: scoreOf(p.after) })),
      });
    } catch (e) {
      setState({ name: "failed", message: (e as Error).message });
    }
  };

  if (state.name === "working") {
    return (
      <p className="rounded-lg border border-line p-3 text-sm text-ink-2" role="status">
        {state.note}…
      </p>
    );
  }
  if (state.name === "done") {
    const before = mean(state.scores.flatMap((s) => (s.before === undefined ? [] : [s.before])));
    const after = mean(state.scores.flatMap((s) => (s.after === undefined ? [] : [s.after])));
    return (
      <div className="space-y-2 rounded-lg border border-line p-3" data-photo-coach="done">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <ScanEye size={15} className="text-logo-primary" /> How far your face moved from neutral
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-ink-3">
              <th className="text-left font-normal" />
              <th className="text-right font-normal">Before</th>
              <th className="text-right font-normal">After</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map((p, i) => (
              <tr key={p.title}>
                <td className="text-ink-2">{p.title}</td>
                <td className="text-right tabular-nums">{pct(state.scores[i].before)}</td>
                <td className="text-right tabular-nums">{pct(state.scores[i].after)}</td>
              </tr>
            ))}
            <tr className="font-semibold" data-photo-average>
              <td>Average</td>
              <td className="text-right tabular-nums">{pct(before)}</td>
              <td className="text-right tabular-nums">{pct(after)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-xs text-ink-3">
          The coach can be wrong, and bigger isn't always better: you're looking for faces that
          match the feeling.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-lg border border-line p-3" data-photo-coach="idle">
      <p className="text-sm text-ink-2">
        The coach can look at each photo on this device and measure how far your face moved from
        neutral.
        {needsModel &&
          ` The first time, it downloads the Face model (${megabytes(COACH_MODELS.face.bytes)}).`}
      </p>
      <button type="button" className={secondary} onClick={() => void run()}>
        <ScanEye size={14} /> Measure the photos
      </button>
      {state.name === "failed" && (
        <p className="text-sm text-ink-3" role="status">
          The coach didn't finish ({state.message}).
        </p>
      )}
    </div>
  );
}
