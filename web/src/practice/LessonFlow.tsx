// A practice or mission lesson, step by step: look back at the sealed
// baseline through the lesson's lens, stretch, compare, then (after the
// mission, if there is one) the One Thing note that finishes the lesson.
// Coming back later picks up at the step where it was left.
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import { Compare } from "./Compare";
import { sinceFor } from "./seasons";
import { SeatingSwitch } from "./seating";
import { TrackMilestone, finishesTrack } from "./TrackReel";
import { useHost } from "./host";
import { LESSONS, lookForSound, pathOrder } from "./lessons";
import { MissionView } from "./Mission";
import { ReviewPanel } from "./Review";
import { localDay, localMs } from "./rules";
import { Stretch } from "./Stretch";
import { ReframeStep, StoryBankStep, StoryBuildStep, StoryLinkStep, SupportNote } from "./Stories";
import type { FocusNote, Lesson, Progress, Video } from "./types";
import { ghost, primary } from "./ui";

type Step =
  | "brief"
  | "notes"
  | "look"
  | "bank"
  | "build"
  | "link"
  | "reframe"
  | "stretch"
  | "compare"
  | "mission"
  | "one_thing"
  | "done";

const STEP_LABEL: Partial<Record<Step, string>> = {
  notes: "Your notes",
  look: "Look back",
  bank: "Your banks",
  build: "Build it",
  link: "Link it",
  reframe: "Reframe",
  stretch: "Practise",
  compare: "Compare",
  mission: "Mission",
  one_thing: "One Thing",
};

const BASELINE_OF = { voice: 1, body: 7, bridge: null, stories: 16, listening: null } as const;

function stepsOf(lesson: Lesson): Step[] {
  // The private journal is its own whole lesson, with no One Thing after it.
  if (lesson.story === "reframe") return ["reframe"];
  const steps: Step[] = [];
  if (lesson.reviewNotes) steps.push("notes");
  if (lesson.look) steps.push("look");
  if (lesson.story === "bank") steps.push("bank");
  if (lesson.story === "build") steps.push("build");
  if (lesson.story === "link") steps.push("link");
  if (lesson.stretch) steps.push("stretch", "compare");
  if (lesson.mission) steps.push("mission");
  steps.push("one_thing");
  return steps;
}

function OneThing({ lesson, onSaved }: { lesson: Lesson; onSaved: () => void }) {
  const host = useHost();
  const [skill, setSkill] = useState(lesson.skill ?? "");
  const [text, setText] = useState("");
  return (
    <form
      className="space-y-3 rounded-lg border border-line p-4"
      data-one-thing
      onSubmit={async (e) => {
        e.preventDefault();
        const note: FocusNote = {
          lesson: lesson.number,
          skill: skill.trim(),
          text: text.trim(),
          at: host.now(),
        };
        await host.store.addNote(note);
        onSaved();
      }}
    >
      <p className="font-medium">Your One Thing</p>
      <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-2 text-lg leading-relaxed">
        <span>The one thing I need to work on with my</span>
        <input
          aria-label="Skill"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          className="w-32 rounded-md border border-logo-primary/50 bg-logo-primary/5 px-2 py-0.5"
        />
        <span>is</span>
        <input
          aria-label="What to work on"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="slowing down at the end of a thought"
          className="min-w-0 flex-1 basis-56 rounded-md border border-logo-primary/50 bg-logo-primary/5 px-2 py-0.5"
        />
      </p>
      <button type="submit" className={primary} disabled={!skill.trim() || !text.trim()}>
        Save and finish the lesson
      </button>
    </form>
  );
}

function NotesReview({ notes, onNext }: { notes: FocusNote[]; onNext: () => void }) {
  return (
    <div className="space-y-3" data-notes-review>
      <p className="text-sm text-ink-2">
        These are the notes you wrote at the end of each lesson. Read them before you start.
      </p>
      {notes.length === 0 ? (
        <p className="text-sm text-ink-3">No notes yet.</p>
      ) : (
        <ol className="space-y-2">
          {[...notes].reverse().map((n) => (
            <li key={n.id} className="rounded-lg border border-line p-3 text-sm">
              <span className="text-ink-3">Lesson {n.lesson} · </span>
              The one thing I need to work on with my <strong>{n.skill}</strong> is{" "}
              <strong>{n.text}</strong>.
            </li>
          ))}
        </ol>
      )}
      <button type="button" className={primary} onClick={onNext}>
        I've read them
      </button>
    </div>
  );
}

export function LessonFlow({ lesson, onBack }: { lesson: Lesson; onBack: () => void }) {
  const host = useHost();
  const steps = stepsOf(lesson);
  const [step, setStep] = useState<Step | null>(null);
  const [bodyFirst, setBodyFirst] = useState(false);
  const [baseline, setBaseline] = useState<Video | undefined>();
  const [baselineBlob, setBaselineBlob] = useState<Blob | undefined>();
  const [notes, setNotes] = useState<FocusNote[]>([]);
  const [progress, setProgress] = useState<Progress | undefined>();
  const [script, setScript] = useState<string | undefined>();

  const log = useCallback(
    async (name: "lesson_started" | "step_done" | "lesson_done") =>
      host.store.logEvent({
        name,
        lesson: lesson.number,
        at: host.now(),
        day: await host.rules.activityDay(localMs(host.now())),
      }),
    [host, lesson.number],
  );

  // Where to pick up, from what's already saved.
  useEffect(() => {
    void (async () => {
      const p = (await host.store.progress()).find((x) => x.lesson === lesson.number);
      setProgress(p);
      setBodyFirst(!!(await host.store.settings()).body_first);
      // Only this season's records count (see seasons.ts).
      const since = await sinceFor(host, lesson.track);
      const baselineLesson = BASELINE_OF[lesson.track];
      if (baselineLesson) {
        const vids = (await host.store.videos(baselineLesson)).filter(
          (v) => v.kind === "baseline" && v.created_at >= since,
        );
        const b = vids.find((v) => v.status === "complete") ?? vids[0];
        setBaseline(b);
        if (b) setBaselineBlob(await host.store.videoBlob(b.id));
      }
      setNotes(await host.store.notes());
      if (p?.done_on != null) {
        setStep("done");
        return;
      }
      if (!p?.opened_on) {
        setStep("brief");
        return;
      }
      const reviews = (await host.store.reviews(lesson.number)).filter((r) => r.at >= since);
      const clips = (await host.store.videos(lesson.number)).filter(
        (v) => v.kind === "stretch" && v.status === "complete" && v.created_at >= since,
      );
      const photos = (await host.store.photos(lesson.number)).filter((x) => x.at >= since);
      const stretched =
        lesson.stretch?.kind === "photos"
          ? photos.filter((x) => x.phase === "warm").length >= lesson.stretch.cards.length
          : clips.length > 0;
      const mission = lesson.mission ? await host.store.mission(lesson.number) : undefined;
      const draft = (await host.store.drafts()).find(
        (d) => d.lesson === lesson.number && d.at >= since,
      );
      setScript(draft?.script || undefined);
      const stories = lesson.story === "bank" ? await host.store.stories() : [];
      const banked = ["stakes", "vulnerable", "funny"].every((b) =>
        stories.some((e) => e.bank === b),
      );
      if (lesson.story === "reframe") setStep("reframe");
      else if (lesson.reviewNotes && !mission) setStep("notes");
      else if (lesson.look && !reviews.some((r) => r.phase === "before")) setStep("look");
      else if (lesson.story === "bank" && !banked) setStep("bank");
      else if (lesson.story === "build" && !draft) setStep("build");
      else if (lesson.story === "link" && !draft) setStep("link");
      else if (lesson.stretch && !stretched) setStep("stretch");
      else if (lesson.stretch && !reviews.some((r) => r.phase === "after")) setStep("compare");
      else if (lesson.mission) setStep("mission");
      else setStep("one_thing");
    })();
    // Read once per lesson.
  }, [lesson.number]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = async (next: Step) => {
    await log("step_done");
    setStep(next);
  };
  const after = (s: Step): Step => steps[steps.indexOf(s) + 1] ?? "one_thing";

  const start = async () => {
    const today = localDay(host.now());
    const p: Progress = {
      lesson: lesson.number,
      opened_on: progress?.opened_on ?? today,
      done_on: null,
    };
    await host.store.setProgress(p);
    setProgress(p);
    await log("lesson_started");
    setStep(steps[0]);
  };

  const finish = async () => {
    const today = localDay(host.now());
    await host.store.setProgress({
      lesson: lesson.number,
      opened_on: progress?.opened_on ?? today,
      done_on: today,
    });
    await log("lesson_done");
    setStep("done");
  };

  if (step === null) return null;
  const order = pathOrder(bodyFirst);
  const nextNumber = order[order.indexOf(lesson.number) + 1];
  const next = LESSONS.find((l) => l.number === nextNumber);
  return (
    <section className="space-y-4" data-practice-lesson={lesson.number} data-step={step}>
      <button type="button" className={ghost} onClick={onBack}>
        <ArrowLeft size={14} /> All lessons
      </button>
      <header className="space-y-1">
        <p className="text-xs text-ink-3">Lesson {lesson.number}</p>
        <h2 className="text-xl font-semibold">{lesson.title}</h2>
        <p className="text-sm text-ink-2">{lesson.summary}</p>
      </header>

      {step !== "brief" && step !== "done" && (
        <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Steps">
          {steps.map((s) => {
            const at = steps.indexOf(s) - steps.indexOf(step);
            return (
              <li
                key={s}
                aria-current={at === 0 ? "step" : undefined}
                className={`rounded-full px-2.5 py-0.5 ${at === 0 ? "bg-logo-primary text-white" : at < 0 ? "bg-logo-primary/15 text-text" : "border border-line text-ink-3"}`}
              >
                {STEP_LABEL[s]}
              </li>
            );
          })}
        </ol>
      )}

      {step === "brief" && (
        <div className="space-y-3 rounded-lg border border-line p-4">
          {lesson.lens && (
            <p className="text-sm">
              <span className="text-ink-3">Looks at: </span>
              {lesson.lens}
            </p>
          )}
          <SeatingSwitch lesson={lesson} />
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {lesson.setup.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <p className="text-sm text-ink-3">About {lesson.minutes} minutes.</p>
          {lesson.optional && <SupportNote />}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => void start()}>
              Start the lesson
            </button>
            {lesson.optional && (
              <button type="button" className={ghost} onClick={() => void finish()} data-skip>
                Skip this lesson
              </button>
            )}
          </div>
        </div>
      )}

      {step === "notes" && <NotesReview notes={notes} onNext={() => void go(after("notes"))} />}

      {step === "look" && lesson.look && (
        <div className="space-y-3">
          {baseline ? (
            <>
              <p className="text-sm text-ink-2">
                {baseline.sealed
                  ? "Your baseline is unsealed. Watch it once through this lesson's lens."
                  : "Your baseline, through this lesson's lens."}
              </p>
              <ReviewPanel
                look={lookForSound(lesson.look, baseline.audio_only)}
                blob={baselineBlob}
                label="Your baseline"
                saveLabel="Done looking"
                durationMs={baseline.duration_ms}
                onSave={async (r) => {
                  await host.store.addReview({
                    lesson: lesson.number,
                    phase: "before",
                    video_id: baseline.id,
                    ...r,
                    at: host.now(),
                  });
                  if (baseline.sealed) await host.store.updateVideo(baseline.id, { sealed: false });
                  await go(after("look"));
                }}
              />
            </>
          ) : (
            <p className="rounded-lg bg-warning-wash p-3 text-sm">
              There's no baseline for this track on this device. Record it first, from its baseline
              lesson.
            </p>
          )}
        </div>
      )}

      {step === "bank" && <StoryBankStep onDone={() => void go(after("bank"))} />}

      {step === "build" && (
        <StoryBuildStep
          lesson={lesson}
          onDone={async () => {
            const saved = (await host.store.drafts()).find((d) => d.lesson === lesson.number);
            setScript(saved?.script || undefined);
            await go(after("build"));
          }}
        />
      )}

      {step === "link" && <StoryLinkStep lesson={lesson} onDone={() => void go(after("link"))} />}

      {step === "reframe" && (
        <ReframeStep onDone={() => void finish()} onSkip={() => void finish()} />
      )}

      {step === "stretch" && (
        <Stretch lesson={lesson} script={script} onDone={() => void go("compare")} />
      )}

      {step === "compare" && (
        <Compare
          lesson={lesson}
          baseline={baseline}
          nextLabel={lesson.mission ? "On to the mission" : "Write your One Thing"}
          onDone={() => void go(after("compare"))}
        />
      )}

      {step === "mission" && <MissionView lesson={lesson} onFinish={() => void go("one_thing")} />}

      {step === "one_thing" && <OneThing lesson={lesson} onSaved={() => void finish()} />}

      {step === "done" && finishesTrack(lesson) && <TrackMilestone track={lesson.track} />}

      {step === "done" && (
        <div className="space-y-3 rounded-lg border border-line p-4" data-lesson-done>
          <p className="flex items-center gap-2 font-medium">
            <Check size={16} className="text-logo-primary" /> Lesson finished
          </p>
          <p className="text-sm text-ink-2">
            {next
              ? `Lesson ${next.number}, ${next.title}, opens on another day: one new lesson a day.`
              : "That's the last lesson for now."}{" "}
            You can run this one again whenever you like.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={onBack}>
              Back to lessons
            </button>
            {lesson.stretch && (
              <button type="button" className={ghost} onClick={() => setStep("stretch")}>
                <RotateCcw size={14} /> Practise again
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
