// How two devices' Practice records come together in a sync. Pure functions
// with no browser or store in them, so they're easy to test.
import type { MissionRecord, PracticeSettings, Progress, SeasonStart } from "./types";

/** A lesson's progress from both devices: opened at the earlier date, done
 * if either finished it (at the earlier date). */
export function mergeProgress(a: Progress | undefined, b: Progress | undefined): Progress {
  if (!a) return b!;
  if (!b) return a;
  const earliest = (x: number | null, y: number | null) =>
    x === null ? y : y === null ? x : Math.min(x, y);
  return {
    lesson: a.lesson,
    opened_on: earliest(a.opened_on, b.opened_on),
    done_on: earliest(a.done_on, b.done_on),
  };
}

/** A mission from both devices: the earlier start, the longer extension,
 * skipped if either skipped it, and every day passed by choice. */
export function mergeMission(
  a: MissionRecord | undefined,
  b: MissionRecord | undefined,
): MissionRecord {
  if (!a) return b!;
  if (!b) return a;
  return {
    ...a,
    started_on: Math.min(a.started_on, b.started_on),
    extra_days: Math.max(a.extra_days, b.extra_days),
    skipped: a.skipped || b.skipped,
    skip_reflection: a.skip_reflection ?? b.skip_reflection,
    passed_by_choice: [...new Set([...a.passed_by_choice, ...b.passed_by_choice])].sort(
      (x, y) => x - y,
    ),
  };
}

const seasonKey = (s: SeasonStart) => `${s.track}:${s.started_at}`;

/** Settings from both devices: the newer ones win, except the reminder,
 * which belongs to each device. Onboarding done anywhere counts, and every
 * season started on either device is kept. */
export function mergeSettings(local: PracticeSettings, remote: PracticeSettings): PracticeSettings {
  const newer = (remote.updated_at ?? 0) > (local.updated_at ?? 0) ? remote : local;
  const seasons = [...(local.seasons ?? []), ...(remote.seasons ?? [])];
  const unique = [...new Map(seasons.map((s) => [seasonKey(s), s])).values()].sort(
    (a, b) => a.started_at - b.started_at,
  );
  return {
    ...newer,
    reminder: local.reminder,
    onboarded: local.onboarded || remote.onboarded,
    seasons: unique.length ? unique : undefined,
    updated_at: Math.max(local.updated_at ?? 0, remote.updated_at ?? 0) || undefined,
  };
}

/** The same recording on both devices: sealed only while sealed on both,
 * opened early if either opened it early. */
export function mergeVideoFlags<T extends { sealed?: unknown; opened_early?: unknown }>(
  local: T,
  remote: T,
): T {
  return {
    ...local,
    sealed: !!local.sealed && !!remote.sealed,
    opened_early: !!local.opened_early || !!remote.opened_early,
  };
}

/** Whether two records hold the same values, ignoring their local ids. */
export function sameRecord(a: Record<string, unknown>, b: Record<string, unknown>) {
  const strip = ({ id: _id, ...rest }: Record<string, unknown>) => rest;
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}
