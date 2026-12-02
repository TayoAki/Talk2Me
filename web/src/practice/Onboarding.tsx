// First open of Practice: what you want from it, when to practise, and the
// privacy promise, a screen each. Everything can be changed later in
// Practice settings.
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { useHost, type ReminderPermission } from "./host";
import { DEFAULT_REMINDER, GOALS, WEEKLY_GOALS } from "./options";
import { ReminderNote } from "./SettingsView";
import type { PracticeSettings } from "./types";
import { ghost, primary } from "./ui";

type Step = "goals" | "time" | "privacy";
const STEPS: Step[] = ["goals", "time", "privacy"];

export function Onboarding({
  settings,
  onDone,
}: {
  settings: PracticeSettings;
  onDone: (s: PracticeSettings) => Promise<void>;
}) {
  const host = useHost();
  const [step, setStep] = useState<Step>("goals");
  const [goals, setGoals] = useState<string[]>(settings.goals);
  const [remind, setRemind] = useState(true);
  const [time, setTime] = useState(settings.reminder ?? DEFAULT_REMINDER);
  const [weekly, setWeekly] = useState(settings.weekly_goal);
  const [permission, setPermission] = useState<ReminderPermission | null>(null);
  useEffect(() => {
    void host.reminders?.permission().then(setPermission);
  }, [host]);
  const at = STEPS.indexOf(step);

  const fromTime = async () => {
    if (remind && host.reminders && permission !== "granted") {
      const ok = await host.reminders.request();
      setPermission(ok ? "granted" : "denied");
    }
    setStep("privacy");
  };

  return (
    <section className="mx-auto max-w-lg space-y-5 py-2" data-onboarding={step}>
      <p className="text-xs text-ink-3" aria-live="polite">
        Step {at + 1} of {STEPS.length}
      </p>

      {step === "goals" && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">What do you want from practice?</h2>
            <p className="text-sm text-ink-2">
              Pick any that fit. The lessons are the same for everyone; this is for you to look back
              on.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {GOALS.map((g) => {
              const on = goals.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setGoals(on ? goals.filter((x) => x !== g) : [...goals, g])}
                  className={`cursor-pointer rounded-lg border px-3 py-2.5 text-start text-sm ${on ? "border-logo-primary bg-logo-primary/10 font-medium" : "border-line-strong hover:bg-wash"}`}
                >
                  {g}
                </button>
              );
            })}
          </div>
          <button type="button" className={primary} onClick={() => setStep("time")}>
            Next
          </button>
        </div>
      )}

      {step === "time" && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">When will you practise?</h2>
            <p className="text-sm text-ink-2">
              Most lessons take 10 to 20 minutes, with one new lesson a day. A spark or a re-run
              keeps the streak on busy days.
            </p>
          </div>
          {host.reminders && (
            <>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>Remind me each day</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={remind}
                  onChange={(e) => setRemind(e.target.checked)}
                  className="h-4 w-4 accent-logo-primary"
                />
              </label>
              {remind && (
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span>At</span>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => e.target.value && setTime(e.target.value)}
                    className="rounded-md border border-line-strong bg-background px-2 py-1"
                  />
                </label>
              )}
            </>
          )}
          <ReminderNote permission={permission} />
          <fieldset className="space-y-1 text-sm">
            <legend>Days a week to aim for</legend>
            <div className="flex gap-1.5" role="radiogroup">
              {WEEKLY_GOALS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={weekly === n}
                  onClick={() => setWeekly(n)}
                  className={`h-9 w-12 cursor-pointer rounded-md border tabular-nums ${weekly === n ? "border-logo-primary bg-logo-primary text-white" : "border-line-strong hover:bg-wash"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => void fromTime()}>
              Next
            </button>
            <button type="button" className={ghost} onClick={() => setStep("goals")}>
              Back
            </button>
          </div>
        </div>
      )}

      {step === "privacy" && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <Lock size={18} /> Your recordings stay with you
            </h2>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-2">
            <li>Videos, notes and check-ins are kept on this device. Nothing is uploaded.</li>
            <li>
              Your first video in each track is sealed. You watch it for the first time in the next
              lesson, so the "before" stays honest.
            </li>
            <li>
              You can back up, move to another device, or delete everything, from Practice settings.
            </li>
            <li>The camera and microphone are only on while a lesson is recording.</li>
          </ul>
          <div className="flex gap-2">
            <button
              type="button"
              className={primary}
              onClick={() =>
                void onDone({
                  ...settings,
                  onboarded: true,
                  goals,
                  reminder: remind && host.reminders ? time : null,
                  weekly_goal: weekly,
                })
              }
            >
              Start practising
            </button>
            <button type="button" className={ghost} onClick={() => setStep("time")}>
              Back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
