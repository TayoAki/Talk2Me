// Progress's seasons card: for each track started again, every season's
// baseline, to watch side by side. A new baseline stays sealed until its
// first Look Back, as everywhere else.
import { useEffect, useState } from "react";
import { Lock, Play } from "lucide-react";
import { useHost } from "./host";
import { TRACKS } from "./lessons";
import { Player } from "./Player";
import { SEASON_BASELINE, currentSeason, seasonSpan } from "./seasons";
import type { PracticeSettings, Track, Video } from "./types";
import { secondary } from "./ui";

const dateOf = (ms: number) =>
  new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(
    ms,
  );

interface Row {
  track: Track;
  seasons: { n: number; video?: Video }[];
}

export function SeasonsCard({ settings }: { settings: PracticeSettings }) {
  const host = useHost();
  const [rows, setRows] = useState<Row[]>([]);
  const [watching, setWatching] = useState<{ track: Track; blobs: (Blob | undefined)[] } | null>(
    null,
  );

  useEffect(() => {
    void (async () => {
      const out: Row[] = [];
      for (const { track } of TRACKS) {
        const lesson = SEASON_BASELINE[track];
        const now = currentSeason(settings, track);
        if (lesson === undefined || now < 2) continue;
        const baselines = (await host.store.videos(lesson)).filter((v) => v.kind === "baseline");
        const seasons = [];
        for (let n = 1; n <= now; n++) {
          const { from, to } = seasonSpan(settings, track, n);
          const within = baselines.filter((v) => v.created_at >= from && v.created_at < to);
          seasons.push({ n, video: within.find((v) => v.status === "complete") ?? within[0] });
        }
        out.push({ track, seasons });
      }
      setRows(out);
    })();
  }, [host, settings]);

  if (rows.length === 0) return null;
  const sealed = (v?: Video) => !!v && v.sealed && !v.opened_early;

  return (
    <div className="space-y-2" data-seasons-card>
      <h3 className="text-sm font-semibold">Seasons</h3>
      {rows.map(({ track, seasons }) => {
        const title = TRACKS.find((t) => t.track === track)?.title ?? track;
        const open = watching?.track === track;
        return (
          <div
            key={track}
            className="space-y-3 rounded-lg border border-line p-3"
            data-seasons={track}
          >
            <p className="text-sm font-medium">{title}</p>
            <ul className="space-y-1 text-sm">
              {seasons.map(({ n, video }) => (
                <li key={n} className="flex justify-between gap-3" data-season-row={n}>
                  <span>Season {n}</span>
                  <span className="text-ink-3">
                    {video ? `Baseline ${dateOf(video.created_at)}` : "No baseline yet"}
                    {sealed(video) && (
                      <Lock size={11} className="ms-1 inline" aria-label="sealed" />
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {!open && seasons.filter((s) => s.video).length >= 2 && (
              <button
                type="button"
                className={secondary}
                onClick={() =>
                  void Promise.all(
                    seasons.map((s) =>
                      s.video && !sealed(s.video)
                        ? host.store.videoBlob(s.video.id)
                        : Promise.resolve(undefined),
                    ),
                  ).then((blobs) => setWatching({ track, blobs }))
                }
                data-watch-seasons={track}
              >
                <Play size={14} /> Watch the baselines side by side
              </button>
            )}
            {open && (
              <div className="grid gap-3 sm:grid-cols-2">
                {seasons.map(({ n, video }, i) =>
                  !video ? null : sealed(video) ? (
                    <div
                      key={n}
                      className="flex aspect-video items-center justify-center gap-1.5 rounded-lg bg-wash p-3 text-center text-sm text-ink-3"
                      data-season-sealed={n}
                    >
                      <Lock size={14} /> Season {n}'s baseline stays sealed until its first Look
                      Back
                    </div>
                  ) : (
                    <Player key={n} blob={watching.blobs[i]} label={`Season ${n} baseline`} />
                  ),
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
