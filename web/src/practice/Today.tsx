// Today: what to do next (a lesson, a mission check-in), the streak and the
// week, a welcome back after a long gap, then every lesson in book order.
import { Check, ChevronDown, Clock, Flag, Flame, Lock, Play, Sparkles } from "lucide-react";
import { LESSONS, TRACKS, lessonOf, pathOrder } from "./lessons";
import { NewSeason } from "./NewSeason";
import { SEASON_BASELINE, currentSeason } from "./seasons";
import {
  AT_RISK_HOUR,
  WELCOME_BACK_DAYS,
  activeThisWeek,
  daysAway,
  mondayOf,
  localHour,
  type ActiveMission,
  type Picture,
} from "./picture";
import { useHost } from "./host";
import type { LessonState } from "./types";
import { primary, secondary } from "./ui";

export const available = (s: LessonState) =>
  s.state === "done" || s.state === "open" || s.state === "opens_now";

function stateLabel(s: LessonState) {
  switch (s.state) {
    case "done":
      return "Done";
    case "open":
      return "In progress";
    case "opens_now":
      return "Open";
    case "opens_tomorrow":
      return "Opens tomorrow";
    case "locked":
      return `Unlocks after lesson ${s.after}`;
  }
}

function StateIcon({ s }: { s: LessonState }) {
  if (s.state === "done") return <Check size={14} className="text-logo-primary" />;
  if (s.state === "locked") return <Lock size={14} className="text-ink-3" />;
  if (s.state === "opens_tomorrow") return <Clock size={14} className="text-ink-3" />;
  return <Play size={14} className="text-logo-primary" />;
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** This week, Monday to Sunday: a circle a day, ticked when practised. */
function WeekStrip({ picture }: { picture: Picture }) {
  const { today, activeDays, streak } = picture;
  const active = new Set(activeDays);
  const frozen = new Set(streak.frozen_days);
  const monday = mondayOf(today);
  return (
    <ol className="grid max-w-xs grid-cols-7 gap-1.5" aria-label="This week">
      {WEEKDAYS.map((name, i) => {
        const day = monday + i;
        const state = active.has(day)
          ? "done"
          : frozen.has(day)
            ? "frozen"
            : day === today
              ? "today"
              : day > today
                ? "future"
                : "missed";
        const said = {
          done: "practised",
          frozen: "covered by a freeze",
          today: "not yet",
          future: "to come",
          missed: "no practice",
        }[state];
        return (
          <li
            key={name}
            className="flex flex-col items-center gap-1"
            aria-label={`${name}${day === today ? " (today)" : ""}: ${said}`}
            data-week-day={state}
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full ${
                state === "done"
                  ? "bg-logo-primary text-white"
                  : state === "frozen"
                    ? "border-2 border-dashed border-logo-primary/60"
                    : state === "today"
                      ? "border-2 border-logo-primary"
                      : "border border-line"
              } ${day === today && state === "done" ? "ring-2 ring-logo-primary/30 ring-offset-1 ring-offset-background" : ""}`}
            >
              {state === "done" && <Check size={14} strokeWidth={3} />}
            </span>
            <span
              className={`text-xs ${day === today ? "font-medium text-text" : "text-ink-3"}`}
              aria-hidden
            >
              {name[0]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** A mission under way: where it stands today, and the way in. */
function MissionRow({
  mission: { lesson, status },
  onOpen,
}: {
  mission: ActiveMission;
  onOpen: (n: number) => void;
}) {
  const l = lessonOf(lesson)!;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3" data-mission-card={lesson}>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs text-ink-3">
          <Flag size={12} /> Mission · Lesson {lesson}
        </p>
        <p className="font-medium">{l.title}</p>
        <p className="text-sm text-ink-2">
          {status.can_finish
            ? "Done enough to finish. Write your One Thing."
            : status.checked_in_today
              ? `Checked in today. ${status.done} of ${status.enough} done.`
              : `${status.done} of ${status.enough} done. Did you do it today?`}
        </p>
      </div>
      <button
        type="button"
        className={status.checked_in_today && !status.can_finish ? secondary : primary}
        onClick={() => onOpen(lesson)}
      >
        {status.can_finish ? "Finish" : status.checked_in_today ? "Open" : "Check in"}
      </button>
    </div>
  );
}

export function Today({
  picture,
  onOpenLesson,
  onSpark,
  onChanged,
}: {
  picture: Picture;
  onOpenLesson: (n: number) => void;
  onSpark: () => void;
  /** Something changed that the picture should be read again for. */
  onChanged: () => void;
}) {
  const host = useHost();
  const { streak, states, today, settings } = picture;
  // The next lesson in the path's order (Body first, if chosen).
  const order = pathOrder(!!settings.body_first);
  const stateOf = (n: number) => states[n - 1];
  const nextNumber = order.find((n) => ["open", "opens_now"].includes(stateOf(n)?.state));
  const nextIndex = nextNumber === undefined ? -1 : nextNumber - 1;
  const next = nextIndex >= 0 ? LESSONS[nextIndex] : null;
  const waitingNumber = order.find((n) => stateOf(n)?.state === "opens_tomorrow");
  const waiting = waitingNumber === undefined ? -1 : waitingNumber - 1;
  const away = daysAway(picture.activeDays, today);
  const welcomeBack = !streak.today_done && away !== null && away >= WELCOME_BACK_DAYS;
  const atRisk =
    !welcomeBack &&
    streak.current > 0 &&
    !streak.today_done &&
    localHour(host.now()) >= AT_RISK_HOUR;
  const week = activeThisWeek(picture.activeDays, today);
  const nextMission = picture.missions.find((m) => m.lesson === next?.number);
  const otherMissions = picture.missions.filter((m) => m !== nextMission);
  const lastNote = picture.notes[0];

  return (
    <section className="space-y-6" data-practice data-today>
      {welcomeBack && (
        <div
          className="space-y-2 rounded-lg border border-logo-primary/40 bg-logo-primary/5 p-4"
          data-welcome-back={away}
        >
          <p className="font-medium">Welcome back</p>
          <p className="text-sm text-ink-2">
            It's been {away} days. Your lessons, notes and recordings are where you left them, and
            your streak starts again today.
          </p>
          {lastNote && (
            <p className="text-sm">
              <span className="text-ink-3">Your last One Thing: </span>
              The one thing I need to work on with my {lastNote.skill} is {lastNote.text}.
            </p>
          )}
        </div>
      )}

      {atRisk && (
        <p
          className="flex items-center gap-2 rounded-lg bg-warning-wash p-3 text-sm"
          data-at-risk
          role="status"
        >
          <Flame size={16} className="shrink-0" />
          Your {streak.current}-day streak ends tonight. A lesson, a re-run or a spark keeps it.
        </p>
      )}

      <div className="space-y-4 rounded-lg border border-line p-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p data-streak={streak.current}>
              {streak.current === 0 ? (
                <span className="text-ink-3">No streak yet</span>
              ) : (
                <>
                  <span className="text-lg font-semibold tabular-nums">{streak.current}</span>
                  {streak.current === 1 ? " day in a row" : " days in a row"}
                </>
              )}
              {streak.freezes > 0 && (
                <span className="text-sm text-ink-3">
                  {" "}
                  · {streak.freezes} {streak.freezes === 1 ? "freeze" : "freezes"}
                </span>
              )}
            </p>
            <p className="text-sm text-ink-3" data-week={week}>
              {week >= settings.weekly_goal ? "Goal reached: " : ""}
              {week} of {settings.weekly_goal} days this week
            </p>
          </div>
          <WeekStrip picture={picture} />
        </div>
        {nextMission ? (
          <MissionRow mission={nextMission} onOpen={onOpenLesson} />
        ) : next ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">
                Lesson {next.number}: {next.title}
              </p>
              <p className="text-sm text-ink-2">
                {next.summary} About {next.minutes} min.
              </p>
            </div>
            <button type="button" className={primary} onClick={() => onOpenLesson(next.number)}>
              <Play size={14} /> {states[nextIndex].state === "open" ? "Continue" : "Start"}
            </button>
          </div>
        ) : waiting >= 0 && streak.today_done ? (
          <p
            className="flex items-start gap-2 text-sm text-ink-2"
            data-opens-tomorrow
            data-done-today
          >
            <Check size={16} className="mt-0.5 shrink-0 text-logo-primary" />
            <span>
              <span className="font-medium text-text">Done for today.</span> Lesson {waiting + 1},{" "}
              {LESSONS[waiting].title}, opens tomorrow. One new lesson a day; finished lessons stay
              open to run again.
            </span>
          </p>
        ) : waiting >= 0 ? (
          <p className="text-sm text-ink-2" data-opens-tomorrow>
            Lesson {waiting + 1}, {LESSONS[waiting].title}, opens tomorrow. One new lesson a day;
            finished lessons stay open to run again.
          </p>
        ) : (
          <p className="text-sm text-ink-2">Every lesson here is done.</p>
        )}
      </div>

      {otherMissions.map((m) => (
        <div key={m.lesson} className="rounded-lg border border-line p-4">
          <MissionRow mission={m} onOpen={onOpenLesson} />
        </div>
      ))}

      <button
        type="button"
        className={`${secondary} w-full justify-start py-3`}
        onClick={onSpark}
        data-add-spark
      >
        <Sparkles size={15} className="text-logo-primary" />
        Add a spark
        <span className="font-normal text-ink-3">· a moment worth keeping</span>
      </button>

      {(settings.body_first
        ? [...TRACKS].sort((a, b) => (b.track === "body" ? 1 : 0) - (a.track === "body" ? 1 : 0))
        : TRACKS
      ).map(({ track, title }) => {
        const rows = LESSONS.map((l, i) => ({ l, s: states[i] })).filter(
          ({ l }) => l.track === track,
        );
        const done = rows.filter(({ s }) => s.state === "done").length;
        const baseline = SEASON_BASELINE[track];
        const season = currentSeason(settings, track);
        return (
          <details
            key={track}
            open={done < rows.length}
            className="group space-y-1"
            data-track={track}
          >
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 px-1 [&::-webkit-details-marker]:hidden">
              <h3 className="text-sm font-semibold">
                {title}
                {season > 1 && (
                  <span className="font-normal text-ink-3" data-season={season}>
                    {" "}
                    · Season {season}
                  </span>
                )}
              </h3>
              <span className="flex items-center gap-1 text-xs text-ink-3 tabular-nums">
                {done} of {rows.length} done
                <ChevronDown
                  size={14}
                  className="self-center transition-transform group-open:rotate-180"
                />
              </span>
            </summary>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {rows.map(({ l, s }) => (
                <li key={l.number}>
                  <button
                    type="button"
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start enabled:cursor-pointer enabled:hover:bg-wash disabled:cursor-default ${l.number === next?.number ? "ring-2 ring-logo-primary ring-inset" : ""}`}
                    disabled={!available(s)}
                    onClick={() => onOpenLesson(l.number)}
                    aria-current={l.number === next?.number ? "step" : undefined}
                    data-lesson={l.number}
                    data-state={s.state}
                  >
                    <span className="w-5 shrink-0 text-end text-sm text-ink-3 tabular-nums">
                      {l.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${available(s) ? "" : "text-ink-3"}`}>
                        {l.title}
                      </span>
                      {s.state === "done" ? (
                        <span className="sr-only">Done</span>
                      ) : (
                        <span className="block text-xs text-ink-3">{stateLabel(s)}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-ink-3 tabular-nums">
                      {l.minutes} min
                    </span>
                    <StateIcon s={s} />
                  </button>
                </li>
              ))}
            </ul>
            {baseline !== undefined && states[baseline - 1]?.state === "done" && (
              <NewSeason track={track} season={season} onStarted={onChanged} />
            )}
          </details>
        );
      })}
    </section>
  );
}
