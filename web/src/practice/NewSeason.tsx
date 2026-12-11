// Starting a track again with a new baseline: from the track's section on
// Today, or from the library after its baseline was deleted.
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useHost } from "./host";
import { TRACKS } from "./lessons";
import { startSeason } from "./seasons";
import type { Track } from "./types";
import { ghost, secondary } from "./ui";

export function NewSeason({
  track,
  season,
  deleted = false,
  onStarted,
  onDismiss,
}: {
  track: Track;
  /** The season the track is in now. */
  season: number;
  /** Offered because the track's baseline was just deleted. */
  deleted?: boolean;
  onStarted: (season: number) => void;
  onDismiss?: () => void;
}) {
  const host = useHost();
  const [asking, setAsking] = useState(deleted);
  const [busy, setBusy] = useState(false);
  const title = TRACKS.find((t) => t.track === track)?.title ?? track;
  const next = season + 1;

  if (!asking) {
    return (
      <button
        type="button"
        className={`${ghost} text-sm`}
        onClick={() => setAsking(true)}
        data-new-season={track}
      >
        <RotateCcw size={14} /> Start Season {next}
      </button>
    );
  }
  return (
    <div
      className="space-y-2 rounded-lg border border-line bg-wash p-3 text-sm"
      data-confirm="season"
      data-track-season={track}
    >
      <p>
        {deleted
          ? `Without a baseline, the ${title} lessons have nothing to compare against. Start Season ${next} to record a new one, and the track's lessons start again from it.`
          : `Start Season ${next} of ${title}? Its lessons start again from a new baseline, one a day.`}{" "}
        Season {season}'s recordings, Look Backs and One Things stay, and Compare can put today's
        practice next to either season's baseline.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={secondary}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void startSeason(host, track).then((n) => {
              setBusy(false);
              setAsking(false);
              onStarted(n);
            });
          }}
        >
          Start Season {next}
        </button>
        <button
          type="button"
          className={ghost}
          onClick={() => {
            setAsking(false);
            onDismiss?.();
          }}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
