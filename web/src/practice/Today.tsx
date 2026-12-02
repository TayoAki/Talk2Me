// Today: what to do next (a lesson, a mission check-in), the streak and the
// week, a welcome back after a long gap, then every lesson in book order.
import { Check, Clock, Flag, Flame, Lock, Play, Sparkles } from "lucide-react";
import { LESSONS, TRACKS, lessonOf } from "./lessons";
import {
  AT_RISK_HOUR,
  WELCOME_BACK_DAYS,
  activeThisWeek,
  daysAway,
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
}: {
  picture: Picture;
  onOpenLesson: (n: number) => void;
  onSpark: () => void;
}) {
  const host = useHost();
  const { streak, states, today, settings } = picture;
  const nextIndex = states.findIndex((s) => s.state === "open" || s.state === "opens_now");
  const next = nextIndex >= 0 ? LESSONS[nextIndex] : null;
  const waiting = states.findIndex((s) => s.state === "opens_tomorrow");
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

      <div className="space-y-3 rounded-lg border border-line p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-sm text-ink-3">Today</p>
          <p className="text-sm" data-streak={streak.current}>
            {streak.current === 0 ? (
              <span className="text-ink-3">No streak yet</span>
            ) : (
              <>
                <span className="font-semibold">{streak.current}</span>
                {streak.current === 1 ? " day in a row" : " days in a row"}
              </>
            )}
            {streak.freezes > 0 && (
              <span className="text-ink-3">
                {" "}
                · {streak.freezes} {streak.freezes === 1 ? "freeze" : "freezes"}
              </span>
            )}
            <span className="text-ink-3" data-week={week}>
              {" "}
              · {week} of {settings.weekly_goal} days this week
            </span>
          </p>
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

      {TRACKS.map(({ track, title }) => (
        <div key={track} className="space-y-1">
          <h3 className="px-1 text-sm font-semibold">{title}</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {LESSONS.map((l, i) => ({ l, s: states[i] }))
              .filter(({ l }) => l.track === track)
              .map(({ l, s }) => (
                <li key={l.number}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-start enabled:cursor-pointer enabled:hover:bg-wash disabled:cursor-default"
                    disabled={!available(s)}
                    onClick={() => onOpenLesson(l.number)}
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
                      <span className="block text-xs text-ink-3">{stateLabel(s)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-ink-3 tabular-nums">
                      {l.minutes} min
                    </span>
                    <StateIcon s={s} />
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
