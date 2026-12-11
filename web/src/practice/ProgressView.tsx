// Progress: the streak and the last five weeks, what's been done so far,
// and every One Thing note, newest first.
import { useEffect, useState } from "react";
import { NotebookPen } from "lucide-react";
import { useHost } from "./host";
import { LESSONS } from "./lessons";
import { activeThisWeek, mondayOf, type Picture } from "./picture";
import { SeasonsCard } from "./SeasonsCard";

const WEEKS = 5;
const DAY_MS = 86_400_000;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

interface Totals {
  clips: number;
  minutes: number;
  checkIns: number;
  sparks: number;
}

export function ProgressView({ picture }: { picture: Picture }) {
  const host = useHost();
  const [totals, setTotals] = useState<Totals | null>(null);
  useEffect(() => {
    void (async () => {
      const videos = await host.store.videos();
      const sparks = await host.store.sparks();
      setTotals({
        clips: videos.length,
        minutes: videos.reduce((n, v) => n + v.duration_ms, 0) / 60_000,
        checkIns: picture.events.filter((e) => e.name === "mission_checkin").length,
        sparks: sparks.length,
      });
    })();
  }, [host, picture.events]);

  const { streak, today, activeDays, settings, notes } = picture;
  const active = new Set(activeDays);
  const frozen = new Set(streak.frozen_days);
  const first = mondayOf(today) - (WEEKS - 1) * 7;
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => first + i);
  const done = picture.states.filter((s) => s.state === "done").length;
  const week = activeThisWeek(activeDays, today);
  const label = (d: number) =>
    new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(d * DAY_MS);

  return (
    <section className="space-y-6" data-progress>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { n: streak.current, label: "days in a row", key: "current" },
          { n: streak.longest, label: "longest streak", key: "longest" },
          {
            n: streak.freezes,
            label: streak.freezes === 1 ? "freeze saved" : "freezes saved",
            key: "freezes",
          },
        ].map((s) => (
          <div key={s.key} className="rounded-lg border border-line p-3" data-stat={s.key}>
            <p className="text-2xl font-semibold tabular-nums">{s.n}</p>
            <p className="text-xs text-ink-3">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-ink-3">
        A freeze is saved for every 7 days in a row (2 at most) and covers a day you miss.
      </p>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold">Last {WEEKS} weeks</h3>
          <p className="text-xs text-ink-3" data-week={week}>
            {week} of {settings.weekly_goal} days this week
          </p>
        </div>
        <div className="grid max-w-sm grid-cols-7 gap-1.5" role="grid" aria-label="Days practised">
          {WEEKDAYS.map((w, i) => (
            <span key={i} className="text-center text-xs text-ink-3" aria-hidden>
              {w}
            </span>
          ))}
          {days.map((d) => {
            const state = active.has(d)
              ? "active"
              : frozen.has(d)
                ? "frozen"
                : d > today
                  ? "future"
                  : "missed";
            return (
              <span
                key={d}
                role="gridcell"
                aria-label={`${label(d)}: ${state === "active" ? "practised" : state === "frozen" ? "covered by a freeze" : state === "future" ? "to come" : "no practice"}`}
                data-day={state}
                className={`aspect-square rounded-md ${
                  state === "active"
                    ? "bg-logo-primary"
                    : state === "frozen"
                      ? "border-2 border-dashed border-logo-primary/60"
                      : state === "future"
                        ? "border border-line opacity-40"
                        : "bg-wash"
                } ${d === today ? "ring-2 ring-text ring-offset-1 ring-offset-background" : ""}`}
              />
            );
          })}
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-logo-primary" /> Practised
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border-2 border-dashed border-logo-primary/60" />{" "}
            Freeze
          </span>
        </p>
      </div>

      {totals && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3" data-totals>
          {[
            ["Lessons done", `${done} of ${LESSONS.length}`],
            ["Recordings", String(totals.clips)],
            ["Minutes on camera", totals.minutes.toFixed(totals.minutes < 10 ? 1 : 0)],
            ["Mission check-ins", String(totals.checkIns)],
            ["Sparks", String(totals.sparks)],
            ["Days practised", String(activeDays.length)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-line px-3 py-2">
              <dt className="text-xs text-ink-3">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <SeasonsCard settings={settings} />

      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Your One Thing notes</h3>
        {notes.length === 0 ? (
          <div
            className="flex items-center gap-3 rounded-lg border border-dashed border-line-strong p-4 text-sm text-ink-2"
            data-empty="notes"
          >
            <NotebookPen size={18} className="shrink-0 text-ink-3" />
            Each lesson ends with one thing to work on. Your notes collect here.
          </div>
        ) : (
          <ol className="space-y-2" data-notes={notes.length}>
            {notes.map((n) => (
              <li key={n.id} className="rounded-lg border border-line p-3 text-sm">
                <span className="text-ink-3">Lesson {n.lesson} · </span>
                The one thing I need to work on with my <strong>{n.skill}</strong> is{" "}
                <strong>{n.text}</strong>.
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
