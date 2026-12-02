// Practice: today's next step and the streak, then every lesson in book
// order with what unlocks it. Shared by the iPhone app and the Mac app.
import { useCallback, useEffect, useState } from "react";
import { Check, Clock, Lock, Play } from "lucide-react";
import { Baseline } from "./Baseline";
import { useHost } from "./host";
import { LESSONS, TRACKS, lessonOf } from "./lessons";
import { localDay } from "./rules";
import type { Lesson, LessonState, Streak } from "./types";
import { ghost, primary } from "./ui";

interface Picture {
  states: LessonState[];
  streak: Streak;
}

const available = (s: LessonState) =>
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

function LessonBrief({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  return (
    <section className="space-y-4" data-practice-lesson={lesson.number}>
      <button type="button" className={ghost} onClick={onBack}>
        All lessons
      </button>
      <header className="space-y-1">
        <p className="text-xs text-ink-3">Lesson {lesson.number}</p>
        <h2 className="text-xl font-semibold">{lesson.title}</h2>
        <p className="text-sm text-ink-2">{lesson.summary}</p>
      </header>
      {lesson.lens && (
        <p className="text-sm">
          <span className="text-ink-3">Looks at: </span>
          {lesson.lens}
        </p>
      )}
      <p className="rounded-lg border border-line p-3 text-sm text-ink-2">
        This lesson's exercise comes in the next update of Practice.
      </p>
    </section>
  );
}

export function PracticeApp() {
  const host = useHost();
  const [picture, setPicture] = useState<Picture | null>(null);
  const [openLesson, setOpenLessonState] = useState<number | null>(null);
  // Coming back from a lesson shows the path only once it's read afresh.
  const setOpenLesson = (n: number | null) => {
    setPicture(null);
    setOpenLessonState(n);
  };

  const refresh = useCallback(async () => {
    const today = localDay(host.now());
    const [progress, events] = await Promise.all([host.store.progress(), host.store.events()]);
    const [states, streak] = await Promise.all([
      host.rules.lessonStates(LESSONS.length, progress, today),
      host.rules.streak(
        events.map((e) => e.day),
        today,
      ),
    ]);
    setPicture({ states, streak });
  }, [host]);

  useEffect(() => {
    void refresh();
  }, [refresh, openLesson]);

  const lesson = openLesson === null ? null : lessonOf(openLesson);
  if (lesson) {
    const back = () => setOpenLesson(null);
    return lesson.kind === "baseline" ? (
      <Baseline lesson={lesson} onBack={back} />
    ) : (
      <LessonBrief lesson={lesson} onBack={back} />
    );
  }
  if (!picture) return null;

  const nextIndex = picture.states.findIndex((s) => s.state === "open" || s.state === "opens_now");
  const next = nextIndex >= 0 ? LESSONS[nextIndex] : null;
  const waiting = picture.states.findIndex((s) => s.state === "opens_tomorrow");
  const { streak } = picture;

  return (
    <section className="space-y-6" data-practice>
      <div className="space-y-3 rounded-lg border border-line p-4">
        <div className="flex items-baseline justify-between gap-3">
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
          </p>
        </div>
        {next ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">
                Lesson {next.number}: {next.title}
              </p>
              <p className="text-sm text-ink-2">
                {next.summary} About {next.minutes} min.
              </p>
            </div>
            <button type="button" className={primary} onClick={() => setOpenLesson(next.number)}>
              <Play size={14} /> Start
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

      {TRACKS.map(({ track, title }) => (
        <div key={track} className="space-y-1">
          <h3 className="px-1 text-sm font-semibold">{title}</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {LESSONS.map((l, i) => ({ l, s: picture.states[i] }))
              .filter(({ l }) => l.track === track)
              .map(({ l, s }) => (
                <li key={l.number}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-start enabled:cursor-pointer enabled:hover:bg-wash disabled:cursor-default"
                    disabled={!available(s)}
                    onClick={() => setOpenLesson(l.number)}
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
