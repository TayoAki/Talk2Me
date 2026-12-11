// Body lessons sitting down (for anyone who can't stand for long): the
// full-body outline becomes a seated one, head to knees, and lessons that
// move about turn from the chair instead.
import { createContext, useContext } from "react";
import type { Lesson } from "./types";

export const SeatingContext = createContext<{
  seated: boolean;
  set: (seated: boolean) => void;
} | null>(null);

/** Whether a lesson can be done seated or standing. */
export const hasSeating = (lesson: Lesson) =>
  lesson.framing === "full_body" || lesson.framing === "seated";

/** The lesson as it's done sitting down, if `seated`. */
export function seatedLesson(lesson: Lesson, seated: boolean): Lesson {
  if (!seated || lesson.framing !== "full_body") return lesson;
  const s = lesson.seated ?? {};
  const stretch =
    lesson.stretch?.kind === "cards" && s.cards
      ? {
          ...lesson.stretch,
          cards: lesson.stretch.cards.map((c, i) => ({ ...c, say: s.cards?.[i] ?? c.say })),
        }
      : lesson.stretch;
  return {
    ...lesson,
    framing: "seated",
    summary: s.summary ?? lesson.summary,
    setup: s.setup ?? lesson.setup,
    stretch,
  };
}

/** Standing or seated, where a body lesson is set up. */
export function SeatingSwitch({ lesson }: { lesson: Lesson }) {
  const seating = useContext(SeatingContext);
  if (!seating || !hasSeating(lesson)) return null;
  return (
    <div
      className="flex items-center gap-2 text-sm"
      data-seating={seating.seated ? "seated" : "standing"}
    >
      <span className="text-ink-3">I'll be</span>
      <div className="flex gap-1" role="group" aria-label="Standing or seated">
        {[
          { seated: false, label: "Standing" },
          { seated: true, label: "Seated" },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={seating.seated === o.seated}
            className={`rounded-full border px-3 py-1 ${seating.seated === o.seated ? "border-logo-primary bg-logo-primary/10 font-medium" : "border-line text-ink-2 hover:bg-wash"}`}
            onClick={() => seating.set(o.seated)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
