// What the Today, Progress and reminder screens read: the lesson states,
// the streak and the days practised, worked out once from the store.
import type { PracticeHost } from "./host";
import { LESSONS, pathOrder } from "./lessons";
import { localDay, localMs } from "./rules";
import { seasonSince } from "./seasons";
import type {
  Day,
  FocusNote,
  LessonState,
  MissionStatus,
  PracticeEvent,
  PracticeSettings,
  Streak,
} from "./types";

/** After this hour, a streak with nothing done today is at risk (as in
 * marshmemos-core's `at_risk`). */
export const AT_RISK_HOUR = 20;
/** A gap this long gets the welcome back card. */
export const WELCOME_BACK_DAYS = 7;

export interface ActiveMission {
  lesson: number;
  status: MissionStatus;
}

export interface Picture {
  today: Day;
  states: LessonState[];
  streak: Streak;
  events: PracticeEvent[];
  activeDays: Day[];
  settings: PracticeSettings;
  notes: FocusNote[];
  missions: ActiveMission[];
}

/** Monday of the week that holds `day` (1970-01-01 was a Thursday). */
export const mondayOf = (day: Day) => day - ((((day + 3) % 7) + 7) % 7);

/** Active days in this Monday-to-Sunday week (as `active_this_week`). */
export const activeThisWeek = (days: Day[], today: Day) =>
  new Set(days.filter((d) => d >= mondayOf(today) && d <= today)).size;

/** Days since the last practice before today, or null if there was none. */
export function daysAway(days: Day[], today: Day): number | null {
  const before = days.filter((d) => d < today);
  return before.length ? today - Math.max(...before) : null;
}

export const localHour = (ms: number) => new Date(ms).getHours();

export async function readPicture(host: PracticeHost): Promise<Picture> {
  const today = await host.rules.activityDay(localMs(host.now()));
  const [progress, events, settings, notes] = await Promise.all([
    host.store.progress(),
    host.store.events(),
    host.store.settings(),
    host.store.notes(),
  ]);
  const activeDays = [...new Set(events.map((e) => e.day))].sort((a, b) => a - b);
  // The rules open lessons in number order; the path's own order (Body
  // first, if chosen) maps lessons to those numbers and back.
  const order = pathOrder(!!settings.body_first);
  const at = (lesson: number) => order.indexOf(lesson) + 1;
  const [inOrder, streak] = await Promise.all([
    host.rules.lessonStates(
      LESSONS.length,
      progress.map((p) => ({ ...p, lesson: at(p.lesson) })),
      localDay(host.now()),
    ),
    host.rules.streak(activeDays, today),
  ]);
  const states: LessonState[] = LESSONS.map((l) => {
    const s = inOrder[at(l.number) - 1];
    return s.state === "locked" ? { state: "locked", after: order[s.after - 1] } : s;
  });
  const missions: ActiveMission[] = [];
  for (const lesson of LESSONS) {
    if (!lesson.mission) continue;
    const p = progress.find((x) => x.lesson === lesson.number);
    if (!p?.opened_on || p.done_on !== null) continue;
    const record = await host.store.mission(lesson.number);
    if (!record) continue;
    const status = await host.rules.missionStatus(
      {
        kind: lesson.mission.kind,
        started_on: record.started_on,
        extra_days: record.extra_days,
        skipped: record.skipped,
        passed_by_choice: record.passed_by_choice,
      },
      (await host.store.checkIns(lesson.number)).filter(
        (c) => c.at >= seasonSince(settings, lesson.track),
      ),
      today,
    );
    missions.push({ lesson: lesson.number, status });
  }
  return { today, states, streak, events, activeDays, settings, notes, missions };
}

const REMINDER_TEXT = {
  title: "Time to practise",
  body: "One lesson, a re-run or a spark keeps your streak going.",
};

/** Plans the device reminder from the settings and today's practice. */
export async function planReminder(host: PracticeHost, picture: Picture) {
  if (!host.reminders) return;
  const done = picture.streak.today_done
    ? picture.today
    : (picture.activeDays[picture.activeDays.length - 1] ?? null);
  try {
    await host.reminders.plan(picture.settings.reminder, done, REMINDER_TEXT);
  } catch {
    // A reminder that can't be planned never blocks practice.
  }
}
