// The video diary: every recording on this device, by lesson. Sealed
// baselines ask before they're watched early; deleting a baseline says what
// it breaks.
import { useCallback, useEffect, useState } from "react";
import { Download, Lock, Play, Trash2, Video as VideoIcon } from "lucide-react";
import { useHost } from "./host";
import { LESSONS, lessonOf } from "./lessons";
import { NewSeason } from "./NewSeason";
import { SEASON_BASELINE, currentSeason, seasonAt, seasonSince } from "./seasons";
import { Player } from "./Player";
import type { PracticeSettings, Track, Video } from "./types";
import { clock, ghost, primary, secondary } from "./ui";

export const megabytes = (bytes: number) =>
  bytes < 1e6
    ? `${Math.max(0, Math.round(bytes / 1e3))} KB`
    : `${(bytes / 1e6).toFixed(bytes < 1e8 ? 1 : 0)} MB`;

const dateOf = (ms: number) =>
  new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(ms);

/** The lessons that look back at a track's baseline. */
const usesBaseline = (lesson: number) => {
  const track = lessonOf(lesson)?.track;
  return LESSONS.filter((l) => l.track === track && l.look).map((l) => l.number);
};

const extensionOf = (mime: string) => (mime.includes("mp4") ? "mp4" : "webm");

type Asking = { id: number; what: "open" | "delete" } | null;

export function Library({ onToday }: { onToday: () => void }) {
  const host = useHost();
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [bytes, setBytes] = useState(0);
  const [playing, setPlaying] = useState<{ id: number; blob: Blob | undefined } | null>(null);
  const [asking, setAsking] = useState<Asking>(null);
  const [settings, setSettings] = useState<PracticeSettings | null>(null);
  /** A track whose current baseline was just deleted. */
  const [lostBaseline, setLostBaseline] = useState<Track | null>(null);

  const load = useCallback(async () => {
    setVideos(await host.store.videos());
    setBytes(await host.store.usage());
    setSettings(await host.store.settings());
  }, [host]);
  useEffect(() => {
    void load();
  }, [load]);

  const play = async (v: Video) => {
    if (v.sealed && !v.opened_early && asking?.id !== v.id) {
      setAsking({ id: v.id, what: "open" });
      return;
    }
    if (v.sealed && !v.opened_early) await host.store.updateVideo(v.id, { opened_early: true });
    setAsking(null);
    setPlaying({ id: v.id, blob: await host.store.videoBlob(v.id) });
    await load();
  };

  const save = async (v: Video) => {
    const blob = await host.store.videoBlob(v.id);
    if (!blob) return;
    const l = lessonOf(v.lesson);
    await host.saveFile(
      `Lesson ${v.lesson} ${l?.title ?? ""} ${v.kind} ${dateOf(v.created_at)}.${extensionOf(v.mime)}`.replace(
        /\s+/g,
        " ",
      ),
      blob,
    );
  };

  const remove = async (v: Video) => {
    await host.store.deleteVideo(v.id);
    if (playing?.id === v.id) setPlaying(null);
    setAsking(null);
    // This season's baseline gone: offer a new season to record another.
    if (
      settings &&
      v.kind === "baseline" &&
      SEASON_BASELINE[v.track] === v.lesson &&
      v.created_at >= seasonSince(settings, v.track)
    ) {
      const left = (await host.store.videos(v.lesson)).some(
        (x) =>
          x.kind === "baseline" &&
          x.status === "complete" &&
          x.created_at >= seasonSince(settings, v.track),
      );
      if (!left) setLostBaseline(v.track);
    }
    await load();
  };

  if (videos === null) return null;
  const offer = lostBaseline && settings && (
    <NewSeason
      track={lostBaseline}
      season={currentSeason(settings, lostBaseline)}
      deleted
      onStarted={() => {
        setLostBaseline(null);
        onToday();
      }}
      onDismiss={() => setLostBaseline(null)}
    />
  );
  if (videos.length === 0) {
    return (
      <div className="space-y-4">
        {offer}
        <div
          className="space-y-3 rounded-lg border border-dashed border-line-strong p-6 text-center"
          data-empty="library"
        >
          <VideoIcon size={22} className="mx-auto text-ink-3" />
          <p className="font-medium">No recordings yet</p>
          <p className="text-sm text-ink-2">
            Your first lesson records a 90-second baseline. Every clip you record shows here.
          </p>
          <button type="button" className={primary} onClick={onToday}>
            Go to today's lesson
          </button>
        </div>
      </div>
    );
  }

  const lessons = [...new Set(videos.map((v) => v.lesson))].sort((a, b) => a - b);
  return (
    <section className="space-y-5" data-library={videos.length}>
      <p className="text-sm text-ink-3">
        {videos.length} {videos.length === 1 ? "recording" : "recordings"} · {megabytes(bytes)} on
        this device. Nothing is uploaded.
      </p>
      {offer}
      {lessons.map((n) => {
        const l = lessonOf(n);
        return (
          <div key={n} className="space-y-1">
            <h3 className="px-1 text-sm font-semibold">
              Lesson {n} · {l?.title}
            </h3>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {videos
                .filter((v) => v.lesson === n)
                .map((v) => {
                  const sealed = v.sealed && !v.opened_early;
                  return (
                    <li key={v.id} className="space-y-3 p-3" data-video={v.id} data-kind={v.kind}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">
                            {v.kind === "baseline" ? "Baseline" : "Practice clip"}
                            <span className="font-normal text-ink-3">
                              {settings && currentSeason(settings, v.track) > 1 && (
                                <span data-video-season>
                                  {" "}
                                  · Season {seasonAt(settings, v.track, v.created_at)}
                                </span>
                              )}{" "}
                              · {clock(v.duration_ms)} · {dateOf(v.created_at)}
                            </span>
                          </p>
                          <p className="flex flex-wrap gap-1.5 text-xs text-ink-3">
                            {sealed && (
                              <span className="inline-flex items-center gap-1" data-sealed>
                                <Lock size={11} /> Sealed until its Look Back
                              </span>
                            )}
                            {v.opened_early && <span>Opened early</span>}
                            {v.status === "partial" && <span>Unfinished take</span>}
                            {v.retake && <span>Retake</span>}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            className={ghost}
                            onClick={() => void play(v)}
                            aria-label="Play"
                          >
                            <Play size={14} />
                          </button>
                          <button
                            type="button"
                            className={ghost}
                            onClick={() => void save(v)}
                            aria-label="Save a copy"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            type="button"
                            className={ghost}
                            onClick={() => setAsking({ id: v.id, what: "delete" })}
                            aria-label="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {asking?.id === v.id && asking.what === "open" && (
                        <div
                          className="space-y-2 rounded-md bg-wash p-3 text-sm"
                          data-confirm="open"
                        >
                          <p>
                            This is your sealed "before" video. It opens in lesson {n + 1}'s Look
                            Back, so that first look is a fresh one. Watch it now anyway?
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={secondary}
                              onClick={() => void play(v)}
                            >
                              Watch it now
                            </button>
                            <button type="button" className={ghost} onClick={() => setAsking(null)}>
                              Keep it sealed
                            </button>
                          </div>
                        </div>
                      )}

                      {asking?.id === v.id && asking.what === "delete" && (
                        <div
                          className="space-y-2 rounded-md bg-warning-wash p-3 text-sm"
                          data-confirm="delete"
                        >
                          <p>
                            {v.kind === "baseline" && v.status === "complete"
                              ? `This is your baseline. Lessons ${usesBaseline(n)[0]} to ${usesBaseline(n)[usesBaseline(n).length - 1]} look back at it and compare against it; without it they have nothing to compare. Delete it anyway? You can then start a new season to record another.`
                              : "Delete this recording from this device?"}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={secondary}
                              onClick={() => void remove(v)}
                            >
                              Delete
                            </button>
                            <button type="button" className={ghost} onClick={() => setAsking(null)}>
                              Keep it
                            </button>
                          </div>
                        </div>
                      )}

                      {playing?.id === v.id && <Player blob={playing.blob} />}
                    </li>
                  );
                })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
