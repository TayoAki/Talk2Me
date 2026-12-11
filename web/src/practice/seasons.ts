// Seasons: a track started again with a new baseline, months later or after
// its baseline was deleted. The season before keeps its recordings, reviews
// and notes; its progress and missions move into the settings, and the
// lessons look only at what came after the new season started.
import type { PracticeHost } from "./host";
import { LESSONS } from "./lessons";
import type { MissionRecord, PracticeSettings, Track } from "./types";

/** The tracks that can start again, and the lesson that records their baseline. */
export const SEASON_BASELINE: Partial<Record<Track, number>> = { voice: 1, body: 7, stories: 16 };

const startsOf = (settings: PracticeSettings, track: Track) =>
  (settings.seasons ?? [])
    .filter((s) => s.track === track)
    .sort((a, b) => a.started_at - b.started_at);

/** The season a track is in: 1, 2, … */
export const currentSeason = (settings: PracticeSettings, track: Track) =>
  startsOf(settings, track).length + 1;

/** When the track's current season started (0 for Season 1). */
export function seasonSince(settings: PracticeSettings, track: Track) {
  const starts = startsOf(settings, track);
  return starts[starts.length - 1]?.started_at ?? 0;
}

/** The season of `track` a record made at `at` belongs to. */
export const seasonAt = (settings: PracticeSettings, track: Track, at: number) =>
  1 + startsOf(settings, track).filter((s) => s.started_at <= at).length;

/** Season `n`'s time span, from its start up to the next one's. */
export function seasonSpan(settings: PracticeSettings, track: Track, n: number) {
  const starts = startsOf(settings, track);
  return {
    from: n <= 1 ? 0 : (starts[n - 2]?.started_at ?? Infinity),
    to: starts[n - 1]?.started_at ?? Infinity,
  };
}

/** Starts the next season of `track`: its lessons go back to the start, from
 * a new baseline. Returns the new season's number. */
export async function startSeason(host: PracticeHost, track: Track): Promise<number> {
  const settings = await host.store.settings();
  const numbers = LESSONS.filter((l) => l.track === track).map((l) => l.number);
  const progress = (await host.store.progress()).filter((p) => numbers.includes(p.lesson));
  const missions = (await Promise.all(numbers.map((n) => host.store.mission(n)))).filter(
    (m): m is MissionRecord => !!m,
  );
  const next: PracticeSettings = {
    ...settings,
    seasons: [
      ...(settings.seasons ?? []),
      { track, started_at: host.now(), previous: { progress, missions } },
    ],
  };
  // The archive is saved first, so nothing is lost if the clearing stops.
  await host.store.saveSettings(next);
  for (const p of progress) await host.store.deleteProgress(p.lesson);
  for (const m of missions) await host.store.deleteMission(m.lesson);
  return currentSeason(next, track);
}

/** When `track`'s current season started, read from the store. */
export const sinceFor = async (host: PracticeHost, track: Track) =>
  seasonSince(await host.store.settings(), track);
