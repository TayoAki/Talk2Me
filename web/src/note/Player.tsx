// The note's recording, docked at the bottom of the screen on every tab.
import type { ReactNode } from "react";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { fmt, iconButton, secondary } from "../ui";
import type { Player as PlayerState, Track } from "./usePlayer";

const TRACK_NAMES: Record<Track, string> = {
  me: "Your microphone",
  others: "Meeting audio",
};

export function Player({ player, above }: { player: PlayerState; above?: ReactNode }) {
  const { tracks, track, playing, timeMs, durationMs } = player;
  if (tracks.length === 0 && !above) return null;
  return (
    <div className="safe-dock fixed inset-x-0 bottom-0 z-10 border-t border-line bg-background">
      <div className="mx-auto max-w-2xl space-y-2 px-4 pt-2">
        {above}
        {tracks.length > 0 && (
          <>
            <input
              type="range"
              aria-label="Position in the recording"
              className="w-full cursor-pointer"
              style={{ accentColor: "var(--color-logo-primary)" }}
              min={0}
              max={Math.max(1, Math.round(durationMs))}
              value={Math.min(timeMs, durationMs)}
              onChange={(e) => player.seek(Number(e.target.value))}
            />
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <span className="text-xs tabular-nums text-ink-3">
                {fmt(timeMs)} / {fmt(durationMs)}
              </span>
              <div className="flex items-center justify-center gap-2">
                <button
                  className={iconButton}
                  aria-label="Back 15 seconds"
                  title="Back 15 seconds"
                  onClick={() => player.skip(-15)}
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-logo-primary text-white hover:opacity-90"
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={player.toggle}
                >
                  {playing ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button
                  className={iconButton}
                  aria-label="Forward 15 seconds"
                  title="Forward 15 seconds"
                  onClick={() => player.skip(15)}
                >
                  <RotateCw size={16} />
                </button>
              </div>
              <span className="flex justify-end">
                {tracks.length > 1 && (
                  <button
                    className={`${secondary} whitespace-nowrap px-2 py-1 text-xs`}
                    aria-label={`Playing ${TRACK_NAMES[track]}; switch track`}
                    onClick={() => player.setTrack(track === "me" ? "others" : "me")}
                  >
                    {TRACK_NAMES[track]}
                  </button>
                )}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
