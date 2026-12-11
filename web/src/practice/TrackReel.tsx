// A track's milestone: finishing its last lesson shows the track's
// before-and-after reel, the baseline then the latest practice clip, played
// back to back.
import { useEffect, useRef, useState } from "react";
import { Award, Play } from "lucide-react";
import { useHost } from "./host";
import { LESSONS, TRACKS } from "./lessons";
import { SEASON_BASELINE, sinceFor } from "./seasons";
import type { Lesson, Track } from "./types";
import { secondary } from "./ui";

const dateOf = (ms: number) =>
  new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(ms);

/** Whether finishing `lesson` finishes a track that has a reel. */
export const finishesTrack = (lesson: Lesson) =>
  SEASON_BASELINE[lesson.track] !== undefined &&
  LESSONS.filter((l) => l.track === lesson.track).pop()?.number === lesson.number;

interface Clip {
  label: string;
  blob: Blob;
}

/** The track's baseline and its latest practice clip, this season. */
async function reelOf(host: ReturnType<typeof useHost>, track: Track): Promise<Clip[]> {
  const since = await sinceFor(host, track);
  const numbers = new Set(LESSONS.filter((l) => l.track === track).map((l) => l.number));
  const videos = (await host.store.videos()).filter(
    (v) => numbers.has(v.lesson) && v.status === "complete" && v.created_at >= since,
  );
  const baseline = videos.find((v) => v.kind === "baseline");
  const latest = videos.find((v) => v.kind === "stretch");
  const clips: Clip[] = [];
  for (const [label, v] of [
    ["Before", baseline],
    ["After", latest],
  ] as const) {
    if (!v) continue;
    const blob = await host.store.videoBlob(v.id);
    if (blob) clips.push({ label: `${label} · ${dateOf(v.created_at)}`, blob });
  }
  return clips;
}

/** Plays the clips one after the other, saying which is on. */
function Reel({ clips }: { clips: Clip[] }) {
  const video = useRef<HTMLVideoElement>(null);
  const [at, setAt] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(clips[at].blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [clips, at]);
  const playing = at > 0;
  useEffect(() => {
    if (playing && url) void video.current?.play().catch(() => undefined);
  }, [playing, url]);
  return (
    <figure className="space-y-1">
      <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
        {url && (
          <video
            ref={video}
            src={url}
            controls
            playsInline
            className="h-full w-full object-contain"
            onEnded={() => setAt((i) => (i + 1 < clips.length ? i + 1 : i))}
          />
        )}
        <span
          className="pointer-events-none absolute top-3 left-3 rounded bg-black/50 px-2 py-0.5 text-sm text-white"
          data-reel-clip={at}
        >
          {clips[at].label}
        </span>
      </div>
      <figcaption className="flex items-center justify-between gap-2 text-xs text-ink-3">
        <span>
          {at + 1} of {clips.length}
        </span>
        {at > 0 && (
          <button
            type="button"
            className={`${secondary} px-2 py-0.5 text-xs`}
            onClick={() => setAt(0)}
          >
            <Play size={12} /> From the start
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** The card for a finished track, with its reel. */
export function TrackMilestone({ track }: { track: Track }) {
  const host = useHost();
  const [clips, setClips] = useState<Clip[] | null>(null);
  useEffect(() => {
    void reelOf(host, track).then(setClips);
  }, [host, track]);
  const title = TRACKS.find((t) => t.track === track)?.title ?? track;
  return (
    <div
      className="space-y-3 rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-4"
      data-milestone={track}
    >
      <p className="flex items-center gap-2 font-medium">
        <Award size={16} className="text-logo-primary" /> You finished the {title} track
      </p>
      {clips && clips.length > 1 ? (
        <>
          <p className="text-sm text-ink-2">
            Your reel: the baseline you recorded first, then your latest practice, one after the
            other.
          </p>
          <Reel clips={clips} />
        </>
      ) : (
        clips && (
          <p className="text-sm text-ink-2">
            Your baseline and practice clips from this track are in the library.
          </p>
        )
      )}
    </div>
  );
}
