// Practice settings: the coach's models, what each is for, its size, and
// whether it's on this device. Download ahead of time or remove to free space.
import { useCallback, useEffect, useState } from "react";
import { ScanEye } from "lucide-react";
import { useHost } from "../host";
import { ghost, secondary } from "../ui";
import { megabytes } from "./CoachPanel";
import { COACH_MODELS, downloadModel, missingModels, removeModel, type CoachModel } from "./vision";

export function ModelManager() {
  const host = useHost();
  const all = Object.keys(COACH_MODELS) as CoachModel[];
  const [missing, setMissing] = useState<CoachModel[] | null>(null);
  const [busy, setBusy] = useState<{ model: CoachModel; fraction: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => setMissing(await missingModels(host.store, all)), [host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void load();
  }, [load]);
  if (!missing) return null;
  return (
    <div className="space-y-3 rounded-lg border border-line p-4" data-coach-models>
      <h3 className="flex items-center gap-2 font-medium">
        <ScanEye size={15} /> Coach
      </h3>
      <p className="text-sm text-ink-2">
        The coach measures your recordings on this device with these models. Each downloads once,
        when a lesson first needs it.
      </p>
      <ul className="divide-y divide-line">
        {all.map((m) => {
          const here = !missing.includes(m);
          const { title, what, bytes } = COACH_MODELS[m];
          return (
            <li
              key={m}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              data-model={m}
            >
              <span className="min-w-0">
                <span className="font-medium">{title}</span>
                <span className="text-ink-3">
                  {" "}
                  · {what} · {megabytes(bytes)}
                </span>
              </span>
              {busy?.model === m ? (
                <span className="text-ink-3 tabular-nums">{Math.round(busy.fraction * 100)}%</span>
              ) : here ? (
                <button
                  type="button"
                  className={ghost}
                  onClick={async () => {
                    await removeModel(host.store, m);
                    await load();
                  }}
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  className={secondary}
                  disabled={busy !== null}
                  onClick={async () => {
                    setError(null);
                    try {
                      await downloadModel(host.store, m, (fraction) =>
                        setBusy({ model: m, fraction }),
                      );
                    } catch (e) {
                      setError((e as Error).message);
                    } finally {
                      setBusy(null);
                      await load();
                    }
                  }}
                >
                  Download
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="text-sm text-ink-3">The download didn't finish ({error}).</p>}
    </div>
  );
}
